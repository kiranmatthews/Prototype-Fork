import type { CustomComponent, DecorKind } from '../level';
import { CRATE_SIZE, LEGACY_CRATE_SIZE as pitch } from '../crateDimensions';
import { SUSPENSION_BEARER_X, SUSPENSION_BEARER_Y, SUSPENSION_BEARER_RADIUS } from '../carlisleTimber';
import type { BonusCourse } from './bonus-course-kit';
import { SKY_BRIDGE_LEVEL } from './sky-bridge';

type P = [number, number, number];
const crest = 3.15, killY = -10;
const perch = 20, lockers = 21;
// The iron bands are 1.035 boxes wide. Leave daylight between neighbours
// and clear the outside straps at the two stone lips after crate enlargement.
const hatchSpacing = 1.05;
const hatchHalfWidth = (radius:number) => CRATE_SIZE*(.5+radius*hatchSpacing)+.03;

/** Cross to the keeper to reveal the bell perch. The second hatch
 * hides the net that launches the player onto it. The timber route always reaches the exit. */
export function createSkyBridgeBonus(name: string): BonusCourse {
  const components: CustomComponent[] = [];
  const put = (c: CustomComponent) => components.push(c);
  const asset = (dkind: DecorKind, p: P, s: P, nm: string, color='#ffffff', yaw=0) =>
    put({t:'decor', dkind, p, s, nm, color, yaw, solid:false, scenerySolid:false, grp:90});
  const fruit = (x:number, y:number) => put({t:'wumpa',p:[x,y,0],grp:2});
  const crate = (nm:string, x:number, y:number, kind:CustomComponent['kind']='wood', grp=2, strapped=false) =>
    put({t:'crate',p:[x,y,0],kind,nm,grp,...(strapped?{strapped,exactCrateY:true}:{}),
      ...(grp!==2 && kind!=='bang'?{outline:true}:{})});

  // Polygon courts and cloud roads supply a floor but no side collision.
  // Stop just below the walk surface so a grounded player can cross the
  // bridge joints. The wall adds no second floor or visible faces.
  const solidSides = (a:number, b:number, top:number, depth:number, nm:string, bottom=killY) =>
    put({t:'wall',p:[(a+b)/2,bottom,0],s:[b-a,top-bottom-.04,depth],
      invisible:true,grp:1,nm:nm+' sides'});
  const court = (a:number, b:number, top:number, nm:string, arch=false) => {
    const w=b-a, mid=(a+b)/2, x=w/2, d=3.2, k=.35;
    put({t:'platform',p:[mid,top-.65,0],s:[w,1.3,d*2],
      pts:[[-x+k,d],[x-k,d],[x,d-k],[x,-d+k],[x-k,-d],[-x+k,-d],[-x,-d+k],[-x,d-k]],
      tex:'coast-stone',color:'#d6cfb8',grp:1,nm});
    solidSides(a,b,top,2*(d-k),nm);
    asset('coastv2ledge',[mid,top-13,0],[w+1.2,11.8,7.8],'Cloudtop anchor cliff cap','#d8dfd9');
    asset('coastv2buttress',[mid,top-46,0],[w+1.8,37,9.4],'Cloudtop anchor shaft','#c8d4d5');
    if(arch) asset('coastarch',[mid,top,-2.65],[11.8,8.2,2.1],'Cloudtop temple portal','#e4d8bd');
    else asset('coastpillar',[mid,top,-2.55],[1.2,3.35,1.2],'Carved bridge marker','#ddd3bb');
    // Recess the coping base into the stone, clear of the pillar bases.
    put({t:'decor',dkind:'block',p:[mid,top+.16,-3],s:[w-.7,.38,.32],tex:'coast-stone',
      color:'#bfb69c',nm:'Weathered rear temple coping',solid:false,grp:90});
  };
  const cloud = (a:number, b:number, top:number, seed:number, nm:string) => {
    put({t:'platform',p:[(a+b)/2,top-.09,0],s:[b-a,.18,5.6],cloudRoad:true,tex:'solid',seed,grp:1,nm});
    solidSides(a,b,top,5.6,nm,top-4.6);
    for(const side of [-1,1]) asset('trialsv2plank',[b-.78,top-.03,side*1.19],
      [2.55,.16,.42],'Timber chevron at the cloud lip','#e5ae69',90-side*17);
  };

  // A charged crouch jump from the lid outclimbs a steel arrow underneath
  // it. Recess a rope net instead. The slam itself earns the high rebound.
  const net = (x:number, top:number, half:number, nm:string) =>
    put({t:'trampoline',p:[x,top-.5,0],s:[2*half-.12,.36,3.2],
      bounce:20,amp:1.32,grp:1,nm});
  const firstHalf = hatchHalfWidth(1);
  court(-23,-5-firstHalf,0,'Cloudhead temple',true);
  court(-5+firstHalf,1.5,0,'Lower bridgehead');
  net(-5,0,firstHalf,'Practice net');
  for(const side of [-1,1]){
    crate('Temple offering',-13+side*pitch/2,0);
    crate('Hanging pair',-5+side*pitch/2,11.85);
  }
  crate('Temple offering cap',-13,pitch);
  for(const i of [-1,0,1])crate('Practice hatch',-5+i*pitch*hatchSpacing,0,'wood',2,true);
  for(const y of [3.4,5.5,7.6,9.7])fruit(-5,y);

  // A slide jump and glide back from the perch must fall short of
  // the hanging pair, including the grind catch above their lids.
  cloud(3.5,10,.7,22554,'First cloud stair');
  cloud(12,20.5,1.4,23747,'Middle cloud stair');
  cloud(22.5,28.5,2.1,24940,'Upper cloud stair');
  for(const [x,y] of [[2.5,2.1],[11,2.8],[21.5,3.5],[29.5,4.5]])fruit(x,y);
  crate('Stair supplies',16.25,1.4);
  crate('Stair supplies',25.5,2.1);

  // Only the net can put the player above the keeper's perch.
  // Leave a clear vertical lane up the middle, then turn left to land.
  const half = hatchHalfWidth(2);
  court(30.5,37-half,crest,'Bell tower approach');
  court(37+half,46,crest,'Lock keeper’s court');
  net(37,crest,half,'Bell tower net');
  for(const i of [-2,-1,0,1,2]){
    const x=37+i*pitch*hatchSpacing;
    crate('Bell tower hatch',x,crest,'wood',2,true);
  }
  // Give the camera a new floor at the turn. With another automatic
  // bounce the bell would pass behind the bonus heading during the hit.
  for(const side of [-1,1])crate('Bell perch',33.4+side*pitch/2,12.35,'metal',perch);
  crate('Lock keeper’s switch',43,crest,'bang',perch);
  // A quick double jump from the perch should ring the bell on head
  // contact. A fully charged air jump and spin off the net must fall short.
  put({t:'crate',nm:'Cloud bell',p:[33.4,19.85,0],kind:'bang',grp:lockers,posedHeadbutt:true});
  for(const [x,y] of [[37,5.9],[37,8],[37,10.1],[37,12.2],[35.7,14.1],[33.4,15.3],[33.4,17],[33.4,18.7]])fruit(x,y);
  fruit(40.6,crest+1.5);

  // The extra stair keeps even a long glide from the bell short of
  // the lockers. The higher bank also rules out a direct net launch.
  cloud(48,53,4.725,25309,'Bell tower stair');
  fruit(47,6);fruit(54,7.5);
  const deck=6.3;
  court(55,61,deck,'Near bridgehead');
  court(71,77,deck,'Far bridgehead');

  // A held arrow rebound from either pier reaches the crown. Breaking
  // its striped foot first brings the arrow down out of range.
  const crown = deck+12.35;
  const bridgeSpan:CustomComponent['bridgeSpan']=[[61,deck,0],[71,deck,0]];
  put({t:'platform',p:[66,deck-.09,0],s:[5,.18,10],yaw:90,bridgeSpan,
    tex:'bridge-timber',color:'#ffffff',grp:1,nm:'Suspended locker bridge'});
  for(const side of [-1,1]){
    put({t:'decor',dkind:'braidedrope',bridgeSpan,solid:false,grp:90,yaw:90,
      p:[66,deck+SUSPENSION_BEARER_Y,side*SUSPENSION_BEARER_X],
      s:[2*SUSPENSION_BEARER_RADIUS,2*SUSPENSION_BEARER_RADIUS,10.8],nm:'Lower bearer rope'});
    const x=66+side*6;
    crate('Striped pier',x,deck,'multihit',lockers);
    crate('Pier arrow',x,deck+pitch,'bouncy',lockers);
    crate('Crown wing',66+side*pitch,crown,'wood',lockers);
    fruit(66+side*5,deck+5.8);
    fruit(66+side*3.4,deck+9.35);
  }
  crate('Crown life',66,crown,'life',lockers);

  // As in the parent's descent, the last cloud gives way to a green bank.
  cloud(79,85,2.625,26133,'Leeward stair');
  court(87,103,-1.05,'Moss temple',true);
  for(const [x,y] of [[78,7.05],[81,3.725],[84,3.725],[86,3.275],[89,.05],[91,.05]])fruit(x,y);
  for(const x of [88,101]){
    asset('trialsv2treea',[x,-4,-14],[18,15,16],'Treetops below the cloud line');
    asset('trialsv2fernb',[x,-1.2,-2.2],[4,2.4,3],'Ferns on the temple bank');
  }
  put({t:'gate',p:[95,-1.05,0],yaw:90,nm:'Return to Sky Bridge',grp:1});

  for(const [i,x] of [-30,5,32,63,101].entries()){
    const z=-25-(i%2)*12;
    asset('coastspire',[x,-42,z],[13,46+(i%2)*8,11],'Cloud spire upper cliff','#dbe6eb',i*63);
    asset('coastv2buttress',[x,-105,z],[18,76,16],'Cloud spire below view','#d0dfe4',i*63);
  }
  for(const [i,[x,y,z,w,d]] of [[-21,-7,-18,18,12],[14,-6,-28,22,14],[45,-8,-16,20,12],[83,-5,-24,18,12]].entries())
    put({t:'platform',p:[x,y-.09,z],s:[w,.18,d],cloudRoad:true,tex:'solid',seed:30803+i*1723,
      solid:false,edgeGrinding:false,grp:90,nm:'Cloudtop floating cumulus scenery'});

  for(const z of [-.83,.83])put({t:'wall',p:[40,-14,z],s:[146,46,.6],invisible:true,grp:3,nm:'Bonus depth boundary'});
  put({t:'camnode',p:[-26,0,0],radius:0,grp:3});
  put({t:'camnode',p:[107,-1.05,0],radius:0,grp:3});
  put({t:'camnode',p:[40,8,0],s:[146,48,18],cameraView:true,radius:1,
    cameraPosition:[2,8.2,22],cameraTarget:[2,5.6,0],cameraFollowDistance:26,cameraFollowTargetHeight:5.3,
    cameraIntroDistance:0,cameraFov:49,cameraAspect:1.3,grp:3,nm:'Cloudtop side view'});
  const atmosphere=structuredClone(SKY_BRIDGE_LEVEL.atmosphere!);
  // Offset the parent's fog for the longer side camera.
  atmosphere.fogNear!+=20;
  atmosphere.fogFar!+=20;
  return {rooms:[],actions:[],data:{v:1,name,spawn:[-18,.12,0],killY,hudMode:'bonus',
    sky:SKY_BRIDGE_LEVEL.sky,keepPlayFog:true,atmosphere,cameraAirLift:.85,components,groups:[
      {id:1,nm:'Stairs, temples and suspended bridge',editorOnly:true},
      {id:2,nm:'Hatches and supplies',editorOnly:true},
      {id:3,nm:'Side view',editorOnly:true},
      {id:perch,nm:'Lock keeper · bell perch'},
      {id:lockers,nm:'Cloud bell · hanging lockers'},
      {id:90,nm:'Cliff roots and treetops',editorOnly:true},
    ]}};
}
