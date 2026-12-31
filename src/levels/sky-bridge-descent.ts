import type { CustomComponent, DecorKind } from '../level';
import { LEGACY_CRATE_SIZE } from '../crateDimensions';
import { SUSPENSION_BEARER_RADIUS, SUSPENSION_BEARER_X, SUSPENSION_BEARER_Y } from '../carlisleTimber';

type Point = [number,number,number];
type Add = (component:CustomComponent)=>void;
const ground=-180, line=-1740.5;
export const SKY_BRIDGE_FINISH:Point=[68,ground,line];
export const SKY_DESCENT_GROUPS=[
  {id:30,nm:'XXIII · The long way down'},
  {id:31,nm:'XXIV · Through the silver lining'},
  {id:32,nm:'XXV · Treetops'},
  {id:33,nm:'XXVI · The last rope bridge'},
  {id:34,nm:'Cloud banks and cliff roots',editorOnly:true},
  {id:35,nm:'Forest canopy and understory',editorOnly:true},
];

// From the last lip at Daybreak. The first step of each flight will catch a
// running dismount. The wider gaps ask for a hop, or a rolling board. Each
// court leaves room to brake, take its cache and start the next four at rest.
const shelves = [
  //                 x    top    near    far      width
  ['Snowcap',         0,  -12, -1467,  -1484,    10,  'cloud'],
  ['Leeward',      -1.7,  -25, -1487,  -1503,     8,  'cloud'],
  ['Long reach',   -3.3,  -40, -1508.5,-1524,     8.4,'cloud'],
  ['Wind temple',     0,  -56, -1527.5,-1551,    14,  'court'],
  ['Silver lining', 2.6,  -72, -1554.5,-1572,     8,  'cloud'],
  ['Thunderhead',   3.6,  -88, -1578,  -1594,     8.5,'cloud'],
  ['Cloudburst',    1.2, -106, -1598,  -1618,     8.5,'cloud'],
  ['Moss temple',     0, -124, -1622,  -1646,    14,  'court'],
  ['First leaves', -2.2, -141, -1650,  -1669,     8.4,'crag'],
  ['Swallow nest', -3.3, -156, -1674.5,-1691,     8,  'crag'],
  ['Crown rock',    1.4, -169, -1694,  -1711,     9,  'crag'],
  ['Forest floor',    0,ground,-1714,  -1749,    16,  'land'],
] as const;

export function descendSkyBridge(add:Add){
  const fruit=(x:number,y:number,z:number,grp:number,nm:string)=>
    add({t:'wumpa',p:[x,y+1.1,z],grp,nm});
  const save=(grp:number,y:number,z:number,nm:string)=>add({t:'checkpoint',p:[0,y,z],grp,nm});
  const prop=(dkind:DecorKind,p:Point,s:Point,yaw:number,nm:string,color='#ffffff',grp=35)=>
    add({t:'decor',dkind,p,s,yaw,nm,color,grp,solid:false,scenerySolid:false,castShadow:false});
  const cache=(x:number,y:number,z:number,grp:number,nm:string,rows:number[])=>{
    for(const [row,n] of rows.entries())for(let i=0;i<n;i++)
      add({t:'crate',kind:'wood',p:[x+(i-(n-1)/2)*LEGACY_CRATE_SIZE,y+row*LEGACY_CRATE_SIZE,z],grp,nm});
  };

  // Lowering the global floor for the forest must not lengthen a miss on the
  // old crossing. Invisible pits meet the old kill height and step down under
  // each landing. Their tops are 25 cm above their authored position.
  const pit=(near:number,far:number,y:number)=>add({t:'pit',p:[0,y-24.25,(near+far)/2],
    s:[200,1,near-far],invisible:true,grp:34,nm:'Void beneath the crossing'});
  let lip=-1464;
  pit(80,lip,0);
  save(30,0,-1458,'Daybreak · start of the descent');
  for(const [i,[nm,x,y,near,far,w,kind]] of shelves.entries()){
    const z=(near+far)/2,d=near-far,grp=30+Math.floor(i/4);
    if(kind==='cloud'){
      add({t:'platform',p:[x,y-.09,z],s:[d,.18,w],yaw:90,cloudRoad:true,tex:'solid',seed:7439+i*1759,grp,nm});
      // White crowns overlap in projection. A short landing strip and a
      // shallow timber chevron mark the two edges of the clear centre.
      for(const n of [0,1,2])prop('trialsv2plank',[x,y-.035,near-.56-n*.39],
        [n===1?3.65:3.25,.15,.37],0,'Landing strip on '+nm,'#ebcb95',34);
      for(const side of [-1,1])prop('trialsv2plank',[x+side*1.19,y-.03,far+.78],
        [2.55,.16,.42],-side*17,'Timber at the cloud lip','#e5ae69',34);
    }else{
      const land=kind==='land',stone=kind==='court',t=land?3:1.2;
      const a=w/2,b=d/2,k=1.15;
      add({t:'platform',p:[x,y-t/2,z],s:[w,t,d],grp,nm,tex:land?'treehouse-loam':stone?'coast-stone':'coast-moss',
        pts:stone?[[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]]:undefined,
        color:y>-100?'#e3dac4':stone?'#bccdab':'#ffffff'});
      prop('coastv2ledge',[x,y-12.8,z],[w+1,12.35,d+1],0,'Cliff below '+nm,
        y>-100?'#dbe4dd':'#a4b98c',34);
      prop('coastv2buttress',[x,y-53,z],[w+2.5,44,d+2],180,'Pillar below '+nm,'#94ada0',34);
      if(stone){
        save(grp,y,far+7,nm);
        cache(i===3?-3.8:3.8,y,far+11,grp,nm+' · offering',[3,3]);
        for(const side of [-1,1])for(const end of [-1,1]){
          const pos:Point=[x+side*(a-1),y,z+end*(b-3.2)],h=side===end?4.65:2.9;
          prop('coastpillar',pos,[1.5,h,1.5],side*13,'Carved marker at '+nm,y>-100?'#eed9b1':'#aec39c',34);
          add({t:'wall',p:pos,s:[1.4,h,1.4],invisible:true,nm:'Temple pillar collision',grp});
        }
      }else if(!land){
        for(const side of [-1,1]){
          prop('trialsv2earthbanka',[x+side*a,y-2.35,z],[d+.1,2.6,2.65],side*90,'Mossy edge of '+nm);
          prop('treehousemossrock',[x+side*(a+.2),y-2.5,z+side*(b-1.4)],
            [3,2.95,4],i*39,'Weathered corner of '+nm);
        }
      }
    }
    if(kind!=='land')pit(lip,far,y);
    // An aim point on the near half, a short trail down the centre and a
    // fruit at the lip. Leave the middle of a checkpoint court to its box.
    fruit(x,y,near-2.3,grp,nm);
    if(kind==='cloud'||kind==='crag')fruit(x,y,z,grp,nm);
    if(kind!=='land')fruit(x,y,far+1.8,grp,nm);
    lip=far;
  }
  save(32,ground,line+9.5,'The forest floor · before the bend');

  // Look almost straight down over the lip. Even on the 18 m steps the old
  // floor must pass behind the camera before the player goes below it.
  add({t:'camnode',cameraView:true,cameraPresentationOnly:true,grp:30,nm:'Look down the cascade',
    p:[0,-90,-1583],s:[44,232,284],radius:16,cameraPosition:[0,-76,-1579.4],cameraTarget:[0,-90,-1583],
    cameraFollowDistance:12.6,cameraFollowTargetHeight:2.4,cameraFollowAcross:.8});
  // A right turn on dry ground. The near bank gives the chase shot room
  // to settle before the side-on line takes over.
  for(const [x,z] of [[0,line+19],[0,line+14],[0,line+5],[.8,line+2],[2.5,line+.5],[5,line],[8,line]])
    fruit(x,ground,z,33,'Follow the clearing east');
  add({t:'zone',p:[38,ground,line-5],s:[100,1,12],dir:'E',sideOn:true,grp:33,nm:'East along the forest floor'});
  add({t:'camnode',p:[38,ground,line],s:[82,44,20],radius:8,grp:33,nm:'Out under the canopy',
    cameraView:true,cameraPresentationOnly:true,cameraKeepDistance:true,
    cameraPosition:[38,ground+4,line+15],cameraTarget:[38,ground+1,line],
    cameraFollowDistance:15.5,cameraFollowLead:.25,cameraFov:41});

  const bank=(a:number,b:number,nm:string)=>{
    const x=(a+b)/2;
    add({t:'platform',p:[x,ground-1.5,line],s:[b-a,3,6],tex:'treehouse-loam',color:'#ffffff',grp:33,nm});
    prop('coastv2ledge',[x,ground-9.4,line],[b-a+.4,8.8,7],0,'Roots of '+nm,'#8da875');
    // Fit the near bank to each run of loam so both jumps remain open
    // all the way to their visible edges in the side camera.
    const count=Math.ceil((b-a)/11),length=(b-a)/count;
    for(let i=0;i<count;i++)prop('trialsv2earthbanka',[a+(i+.5)*length,ground-4,line+2.95],
      [length,3.94,4],i%2?180:0,'Cut bank above the ravine');
  };
  bank(8,18.5,'The old trail');bank(21.5,28,'West bridgehead');
  bank(42,49,'East bridgehead');bank(52.5,76,'The sunlit clearing');
  for(const side of [-1,1])prop('trialsv2earthbanka',[35+side*7.15,ground-4,line],
    [6,3.9,2.4],side*90,'Roots beneath the bridge');
  const bridgeSpan:CustomComponent['bridgeSpan']=[[28,ground,line],[42,ground,line]];
  add({t:'platform',p:[35,ground-.09,line],s:[5,.18,14],yaw:90,bridgeSpan,
    tex:'bridge-timber',color:'#ffffff',grp:33,nm:'The last rope bridge'});
  for(const side of [-1,1])add({t:'decor',dkind:'braidedrope',bridgeSpan,solid:false,
    p:[35,ground+SUSPENSION_BEARER_Y,line+side*SUSPENSION_BEARER_X],yaw:90,
    s:[2*SUSPENSION_BEARER_RADIUS,2*SUSPENSION_BEARER_RADIUS,14.8],grp:33,nm:'Lashings beneath the trail'});
  for(const x of [14,17,23,26,29,32,35,38,41,44,47.5,54,57,60,65.5])
    fruit(x,ground,line,33,'Along the ravine');
  for(const x of [20,50.75])fruit(x,ground+2,line,33,'Over the ravine');
  cache(11,ground,line,33,'Trailhead stores',[2,2]);
  cache(45,ground,line,33,'Far bank stores',[2,2]);

  // The mist has an underside. The two banks close in over the last cloud
  // step and continue over the trees. Keep a slot for the rider and camera.
  for(const [i,[x,y,z,w,d]] of [
    [-13,-25,-1480,14,18],[12,-46,-1510,19,18],[-14,-63,-1540,14,21],
    [15,-81,-1566,14,21],[-10,-95,-1584,18,22],[16,-99,-1592,14,22],
    [-12,-107,-1610,15,22],[13,-109,-1620,14,23],[-15,-113,-1635,15,21],
    [12,-113,-1645,13,20],
  ].entries()){
    add({t:'platform',p:[x,y-.09,z],s:[w,.18,d],cloudRoad:true,solid:false,tex:'solid',
      seed:19213+i*2143,grp:34,nm:'Cloud shelf above the canopy'});
  }
  for(const [i,[x,y,z]] of [[15,-17,-1489],[-18,-32,-1520],[17,-61,-1545],[-13,-74,-1561],
    [20,-118,-1626],[-17,-126,-1654],[17,-137,-1670]].entries()){
    prop('coastspire',[x,y-47,z],[13,47,15],i*107,'Stone needle in the mist',i<4?'#d3e1e4':'#a6beac',34);
    prop('coastv2buttress',[x,y-94,z],[17,58,17],i*107,'Needle root','#a5baba',34);
  }
  // The green starts at the lip. Let isolated crowns break the haze first,
  // then show the trunks, and finally the ground beneath those same trees.
  for(const [i,[,x,y,near,far,w]] of shelves.slice(7,11).entries()){
    const side=i%2?-1:1;
    prop('trialsv2groundcovera',[x+side*(w/2-.45),y-.15,far+3],[4.3,.95,2.2],side*76,'Moss on the cliff lip');
    prop(i%2?'trialsv2ferna':'trialsv2fernb',[x-side*(w/2-.45),y-.16,near-4],[3.1,1.7,2.9],i*79,'First ferns');
    prop('trialsv2crownb',[x+side*14,y-19,(near+far)/2-6],[19,7.4,18],i*61,'Crown over the valley');
  }
  for(const [i,[x,z,w]] of [[-18,-1677,26],[16,-1693,26],[-19,-1711,28],[21,-1717,22],[-18,-1726,23],[-13,-1738,20]].entries()){
    prop('trialsv2treea',[x,ground-3,z],[w,w*.73,w],i*91,'Old tree rising beside the trail');
    prop('coastv2ledge',[x,ground-15,z],[w+1,13,w],i*32,'Rooted valley walls','#90a582');
    prop('trialsv3thicket',[x*.66,ground-2,z],[9,5.3,7],i*71,'Undergrowth beyond the trail');
  }
  // In the overhead view the grove continues down into a wooded valley.
  // Its floor is scenery below the playable area.
  for(const z of [-1674,-1712]){
    prop('coastv2ledge',[0,ground-50,z],[84,24,54],0,'Deep forest floor','#69846a');
    for(const side of [-1,1])prop('trialsv2crownb',[side*18,ground-22,z],[38,12,42],side*14,'Valley canopy','#b3ca9d');
  }
  for(const side of [-1,1])for(const z of [-1718,-1727,-1735]){
    if(side>0&&z<line+9)continue;
    prop('trialsv2earthbanka',[side*7.4,ground-1.8,z],[9.5,2.6,4.6],side*89,'Bank at the foot of the descent');
    prop('trialsv2groundcovera',[side*5.7,ground-.2,z+side],[6,1.1,2.9],side*95,'First steps on land');
    prop('trialsv2fernb',[side*6.7,ground+.1,z-side],[4.9,2.8,4.7],z,'Forest fringe');
  }
  // A fallen trunk closes the forward view on the outside of the bend.
  add({t:'decor',dkind:'carvedlog',p:[-.7,ground-.08,line-2.15],s:[14,1.7,1.9],
    solid:true,grp:33,nm:'Fallen tree at the turn'});
  prop('trialsv2treea',[-3,ground-5,line-23],[34,31,30],52,'Beyond the fallen tree');
  prop('trialsv3thicket',[-2,ground-1.5,line-10],[12,6,8],97,'Saplings behind the trunk');
  // Three planes of forest for the side camera. Frame the two jumps with
  // low foreground planting, leaving the fruit arcs and landings uncovered.
  for(const [i,x] of [-7,7,21,35,49,63,77].entries()){
    const z=line-14-(i%3)*2,w=24+(i%3)*3;
    prop('coastv2ledge',[x,ground-18,line-15],[23,17.6,22],0,'Back of the wooded gorge','#8cab88');
    prop('coastv2buttress',[x,ground-46,line-15],[23,35,24],180,'Ravine below the roots','#759578');
    prop(i%2?'trialsv2treea':'trialsv2treeb',[x,ground-1.1,z],[w,w*.73,w*(i%2?1:.72)],
      i*77,'Ancient tree behind the crossing');
    prop('trialsv3thicket',[x-2,ground-1.3,line-7.8],[12,6.8,7.8],i*148,'Forest understory');
    prop('trialsv2earthbanka',[x+1,ground-2.2,line-5.1],[15.5,3.1,6],i%2?175:8,'Mossy far bank');
    prop('trialsv3bough',[x+4,ground+6.5+i%3,line-5],[16,6,8],i%2?165:-8,'Overhanging branch');
    prop('trialsv2treeb',[x-6,ground-9,line-33],[37,32,29],i*53,'Distant forest in the haze','#b3c9ae');
  }
  for(const [i,x] of [-5,5,14.8,24.7,45.5,56,64,73].entries()){
    prop(i%3?'trialsv2ferna':'trialsv2fernb',[x,ground-.4,line-3.45],[4.4,2.45,4.1],i*57,'Ferns along the trail');
    prop('trialsv2groundcovera',[x,ground-.26,line+2.8],[5.6,1.08,3.1],i%2?8:172,'Low growth on the near bank');
    prop('treehousemossrock',[x,ground-2.7,line+2.9],[5.7,2.8,3.2],i*11,'Mossy stone under the trail');
  }
}
