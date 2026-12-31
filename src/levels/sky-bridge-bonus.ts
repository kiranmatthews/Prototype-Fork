import type { CustomComponent, DecorKind } from '../level';
import { CRATE_SIZE, LEGACY_CRATE_SIZE as pitch } from '../crateDimensions';
import { SUSPENSION_BEARER_X, SUSPENSION_BEARER_Y, SUSPENSION_BEARER_RADIUS } from '../carlisleTimber';
import type { BonusCourse } from './bonus-course-kit';
import { SKY_BRIDGE_LEVEL } from './sky-bridge';

type P = [number, number, number];
const crest = 3.15, killY = -10;
const springs = 20, lockers = 21;
// The iron bands are 1.035 boxes wide. Leave daylight between neighbours
// and clear the outside straps at the two stone lips after crate enlargement.
const hatchSpacing = 1.05;
const hatchHalfWidth = (radius:number) => CRATE_SIZE*(.5+radius*hatchSpacing)+.03;

/** Cross the second hatch intact to arm the catch below it. Breaking it
 * opens the way UP to the bell. The timber route always reaches the exit. */
export function createSkyBridgeBonus(name: string): BonusCourse {
  const components: CustomComponent[] = [];
  const put = (c: CustomComponent) => components.push(c);
  const asset = (dkind: DecorKind, p: P, s: P, nm: string, color='#ffffff', yaw=0) =>
    put({t:'decor', dkind, p, s, nm, color, yaw, solid:false, scenerySolid:false, grp:90});
  const fruit = (x:number, y:number) => put({t:'wumpa',p:[x,y,0],grp:2});
  const crate = (nm:string, x:number, y:number, kind:CustomComponent['kind']='wood', grp=2, strapped=false) =>
    put({t:'crate',p:[x,y,0],kind,nm,grp,...(strapped?{strapped}:{}),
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

  // The first hatch rests directly on a working bed. A slam removes all
  // three straps and the steel kicks the player up through the hanging pair.
  const firstHalf = hatchHalfWidth(1);
  court(-11,7-firstHalf,0,'Cloudhead temple',true);
  court(7+firstHalf,13,0,'Lower bridgehead');
  for(const side of [-1,1]){
    crate('Temple offering',-1+side*pitch/2,0);
    crate('Hanging pair',7+side*pitch/2,7.9);
  }
  crate('Temple offering cap',-1,pitch);
  for(const i of [-1,0,1]){
    const x=7+i*pitch*hatchSpacing;
    crate('Open spring',x,-CRATE_SIZE,'metalbounce');
    crate('Practice hatch',x,pitch-CRATE_SIZE,'wood',2,true);
  }
  fruit(7,3.4);fruit(7,5.8);

  cloud(15,20.5,1.05,23747,'First cloud stair');
  cloud(22.5,28.5,2.1,24940,'Upper cloud stair');
  for(const [i,x] of [14,21.5,29.5].entries())fruit(x,2.4+1.05*i);
  for(const side of [-1,1])crate('Stair supplies',25.5+side*pitch/2,2.1);

  // Leave air between the lid and the ghost springs. The lid must stay up
  // until the slam, even while its catch is still just an outline.
  const half = hatchHalfWidth(2);
  court(30.5,37-half,crest,'Bell tower approach');
  court(37+half,47,crest,'Lock keeper’s court');
  for(const i of [-2,-1,0,1,2]){
    const x=37+i*pitch*hatchSpacing;
    crate('Bell tower hatch',x,crest,'wood',2,true);
    crate('Hidden spring',x,crest-.48-CRATE_SIZE,'metalbounce',springs);
  }
  crate('Lock keeper’s switch',43,crest,'bang',springs);
  crate('Cloud bell',37,12.5,'bang',lockers);
  for(const y of [5.9,7.65,9.4,11.15])fruit(37,y);
  fruit(40.6,crest+1.5);

  // The bell fills the arc above the loaded bridge. Either striped pier
  // gives several tries at the crown before the player cashes in the stack.
  court(57,63,crest,'Far bridgehead');
  const bridgeSpan:CustomComponent['bridgeSpan']=[[47,crest,0],[57,crest,0]];
  put({t:'platform',p:[52,crest-.09,0],s:[5,.18,10],yaw:90,bridgeSpan,
    tex:'bridge-timber',color:'#ffffff',grp:1,nm:'Suspended locker bridge'});
  for(const side of [-1,1]){
    put({t:'decor',dkind:'braidedrope',bridgeSpan,solid:false,grp:90,yaw:90,
      p:[52,crest+SUSPENSION_BEARER_Y,side*SUSPENSION_BEARER_X],
      s:[2*SUSPENSION_BEARER_RADIUS,2*SUSPENSION_BEARER_RADIUS,10.8],nm:'Lower bearer rope'});
    const x=52+side*6;
    crate('Locker foot',x,crest,'wood',lockers);
    crate('Striped pier',x,crest+pitch,'multihit',lockers);
    crate('Crown wing',52+side*pitch,crest+8.65,'wood',lockers);
    fruit(52+side*3.5,crest+5.6);
  }
  crate('Crown life',52,crest+8.65,'life',lockers);

  // As in the parent's descent, the last cloud gives way to a green bank.
  cloud(65,71,1.05,26133,'Leeward stair');
  court(73,89,-1.05,'Moss temple',true);
  for(const [x,y] of [[64,3.9],[67,2.15],[70,2.15],[72,1.7],[75,.05],[77,.05]])fruit(x,y);
  for(const x of [74,87]){
    asset('trialsv2treea',[x,-4,-14],[18,15,16],'Treetops below the cloud line');
    asset('trialsv2fernb',[x,-1.2,-2.2],[4,2.4,3],'Ferns on the temple bank');
  }
  put({t:'gate',p:[81,-1.05,0],yaw:90,nm:'Return to Sky Bridge',grp:1});

  for(const [i,x] of [-24,16,32,63,93].entries()){
    const z=-25-(i%2)*12;
    asset('coastspire',[x,-42,z],[13,46+(i%2)*8,11],'Cloud spire upper cliff','#dbe6eb',i*63);
    asset('coastv2buttress',[x,-105,z],[18,76,16],'Cloud spire below view','#d0dfe4',i*63);
  }
  for(const [i,[x,y,z,w,d]] of [[-15,-7,-18,18,12],[14,-6,-28,22,14],[45,-8,-16,20,12],[76,-5,-24,18,12]].entries())
    put({t:'platform',p:[x,y-.09,z],s:[w,.18,d],cloudRoad:true,tex:'solid',seed:30803+i*1723,
      solid:false,edgeGrinding:false,grp:90,nm:'Cloudtop floating cumulus scenery'});

  for(const z of [-.83,.83])put({t:'wall',p:[39,-14,z],s:[120,46,.6],invisible:true,grp:3,nm:'Bonus depth boundary'});
  put({t:'camnode',p:[-14,0,0],radius:0,grp:3});
  put({t:'camnode',p:[93,-1.05,0],radius:0,grp:3});
  put({t:'camnode',p:[39,8,0],s:[120,48,18],cameraView:true,radius:1,
    cameraPosition:[2,8.2,22],cameraTarget:[2,5.6,0],cameraFollowDistance:26,cameraFollowTargetHeight:5.3,
    cameraIntroDistance:0,cameraFov:49,cameraAspect:1.3,grp:3,nm:'Cloudtop side view'});
  const atmosphere=structuredClone(SKY_BRIDGE_LEVEL.atmosphere!);
  // Offset the parent's fog for the longer side camera.
  atmosphere.fogNear!+=20;
  atmosphere.fogFar!+=20;
  return {rooms:[],actions:[],data:{v:1,name,spawn:[-6,.12,0],killY,hudMode:'bonus',
    sky:SKY_BRIDGE_LEVEL.sky,keepPlayFog:true,atmosphere,cameraAirLift:.85,components,groups:[
      {id:1,nm:'Stairs, temples and suspended bridge',editorOnly:true},
      {id:2,nm:'Hatches and supplies',editorOnly:true},
      {id:3,nm:'Side view',editorOnly:true},
      {id:springs,nm:'Lock keeper · spring bed'},
      {id:lockers,nm:'Cloud bell · hanging lockers'},
      {id:90,nm:'Cliff roots and treetops',editorOnly:true},
    ]}};
}
