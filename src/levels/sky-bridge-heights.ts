import type { CustomComponent } from '../level';
import { FROZEN_BOARD_GLAZE } from '../carlisleTimber';
import { CRATE_SIZE, LEGACY_CRATE_SIZE } from '../crateDimensions';

export interface SkyIsland {
  name:string; group:number; z:number; d:number; w:number; arch:boolean; x?:number; y?:number;
}
export interface SkySpan {
  near:number; far:number; group:number; x?:number; width?:number; runway?:boolean;
  boards: ['ice'|'timber'|'split',number,number,number?][];
}
interface BridgeKit {
  add:(c:CustomComponent)=>void;
  island:(spec:SkyIsland)=>void;
  suspension:(spec:SkySpan)=>void;
}

export const SKY_HEIGHTS_GROUPS = [
  {id:13,nm:'X · Thaw line'}, {id:14,nm:'XI · The cloud stair'},
  {id:15,nm:'XII · Weavers’ crossing'}, {id:16,nm:'XIII · The sky foundry'},
  {id:17,nm:'XIV · The wandering stones'}, {id:18,nm:'XV · The bell tower'},
  {id:19,nm:'XVI · East wind'}, {id:20,nm:'XVII · Sunward flight'},
  {id:21,nm:'XVIII · The divided sky'}, {id:22,nm:'XIX · Meltwater'},
  {id:23,nm:'XX · The swallow’s turn'}, {id:24,nm:'XXI · Falling causeway'},
  {id:25,nm:'XXII · Daybreak'},
  // A switch powers every crate in its group. Keep the foundry's two
  // circuits independent of one another and of both optional caches.
  {id:26,nm:'Lock keeper’s switch and cargo'}, {id:27,nm:'Meltwater switch and cargo'},
  {id:28,nm:'Bell and stepping stones'}, {id:29,nm:'Fuse and launch pad'},
];

export const SKY_HEIGHTS_FLIGHTS = [
  {name:'Sunward',group:20,runup:-1051,takeoff:-1077,landing:-1093,kicker:1.8},
  {name:'Meltwater',group:22,runup:-1195,takeoff:-1227,landing:-1242,kicker:1.35},
  {name:'Daybreak',group:25,runup:-1403,takeoff:-1426,landing:-1442,kicker:1.95},
] as const;

export const SKY_HEIGHTS_RAILS = [
  {name:'East wind',group:19,near:-993,far:-1035,x:0,bow:6,lift:2.4},
  {name:'West arch',group:21,near:-1134,far:-1177,x:-1.5,bow:-6,lift:1.1},
  {name:'East arch',group:21,near:-1134,far:-1177,x:1.5,bow:7,lift:3.8},
  {name:'Swallow’s turn',group:23,near:-1277,far:-1317,x:0,bow:-5,lift:2.8},
] as const;

/** Two more 488 m crossings beyond the far-cloud observatory. Each chapter
 * starts and ends on masonry. All three lines through the weavers' court
 * (timber, ice and the upper ropes) can be left at the middle island. */
export function extendSkyBridge({add,island,suspension}:BridgeKit){
  const landing=(group:number,name:string,z:number,d:number,w=13.2,arch=false,y=0)=>
    island({group,name,z,d,w,arch,y});
  const checkpoint=(grp:number,z:number)=>add({t:'checkpoint',p:[0,0,z],grp});
  const fruit=(grp:number,x:number,y:number,z:number,nm:string)=>add({t:'wumpa',p:[x,y+1.1,z],grp,nm});
  const trail=(grp:number,nm:string,x:number,zs:number[],y=0)=>{
    for(const z of zs)fruit(grp,x,y,z,nm);
  };
  const guard=(grp:number,nm:string,foe:CustomComponent['foe'],x:number,z:number,range:number,speed:number,y=0)=>
    add({t:'enemy',foe,p:[x,y,z],range,speed,axis:'x',grp,nm});
  const frost=(grp:number,z:number,x:number,nm:string)=>
    add({t:'crate',kind:'nitro',p:[x,FROZEN_BOARD_GLAZE,z],grp,nm});
  const cloud=(grp:number,nm:string,x:number,y:number,z:number,w:number,d:number)=>{
    add({t:'platform',p:[x,y-.09,z],s:[d,.18,w],yaw:90,cloudRoad:true,tex:'solid',seed:8317-z*13,grp,nm});
    fruit(grp,x,y,z,nm);
  };

  // The new deliveries run lengthwise. Rows invite a board pass. Stepped
  // stacks ask for a second hit and reveal their top prize from the approach.
  // The whole formation expands together on the standard .96 m source grid.
  const cache=(grp:number,nm:string,x:number,z:number,rows:number[],top:'life'|'wood'|'outline'='wood',y=0)=>{
    for(const [j,count] of rows.entries())for(let i=0;i<count;i++){
      add({t:'crate',kind:top==='life'&&j===rows.length-1?'life':'wood',
        ...(top==='outline'?{outline:true}:{}),p:[x,y+j*.96,z+(i-(count-1)/2)*.96],grp,nm});
    }
  };
  const reveal=(grp:number,nm:string,x:number,z:number)=>add({t:'crate',kind:'bang',p:[x,0,z],grp,nm});

  // A fixed entrance after the long flight gives the rider a choice between
  // staying high on either rope and running the two breaking decks below.
  checkpoint(13,-483);
  suspension({near:-487,far:-516,group:13,boards:[
    ['timber',-487,-501],['split',-501,-508.5,1.2],['split',-508.5,-516,1.1],
  ]});
  trail(13,'Follow the parting planks',0,[-491,-497,-504,-512]);
  landing(13,'Thaw line watch',-522,12);
  guard(13,'Crab crossing the thaw line','grunt',-.5,-523,1.25,2);
  cache(13,'Watchman’s stores',-3.6,-521,[3,2]);
  cache(13,'Turn onto the frost',3.3,-524,[4]);
  suspension({near:-528,far:-552,group:13,boards:[['ice',-530,-550]]});
  frost(13,-540,-1.2,'Thaw line · keep right');
  trail(13,'Dry side of the thaw',1.1,[-527,-532,-537,-542,-547],FROZEN_BOARD_GLAZE);
  landing(13,'Foot of the cloud stair',-561,18,14,true);
  cache(13,'Left of the stair arch',-3.1,-556,[3,3]);
  cache(13,'Stair approach',4.9,-565,[3,2,1]);

  // A staircase on the west side climbs to a lookout 3.15 m above the ropes.
  // The east rail curls around its outside. Both meet on the raised stone.
  checkpoint(14,-562);
  cloud(14,'First stair',-1.6,1.05,-576,5.8,8);
  cloud(14,'West stair',-3.4,2.1,-586,5.4,8);
  cloud(14,'Crest stair',-1.6,3.15,-596,5.4,8);
  add({t:'rail',p:[2.6,.85,-568],pts:[[0,0],[0,-6,3,0],[4,-17,6,1.6],
    [4,-24,5,2.6],[0,-33,4,3.15],[0,-37,0,3.15]],grp:14,nm:'Stairway outside rail'});
  for(const [x,y,z] of [[2.6,.85,-572],[4,1.4,-578],[6,2.25,-584],[6.5,3.25,-590],[4.5,3.95,-597],[2.6,4,-603]])
    fruit(14,x,y,z,'Outside rail to the high cache');
  landing(14,'High roost',-607,10,13.6,false,3.15);
  guard(14,'Spring shell below the high prize','turtle',2.2,-608,.65,1.6,3.15);
  cache(14,'High roost life',3.9,-608,[3,2,1],'life',3.15);
  cache(14,'West stair reward',-3.3,-605,[3,2],'wood',3.15);
  cloud(14,'East descent',1.6,2.1,-618,5.6,8);
  cloud(14,'Weavers’ step',3.4,1.05,-628,5.6,8);
  landing(14,'Weavers’ gallery',-643,18,17.6);
  cache(14,'West loom',-5,-642,[4,3]);
  cache(14,'East loom',5,-642,[4,3]);

  // Two independently suspended paths. Change sides on the island to keep
  // the same footing, or hold one line and adapt to the surface change.
  checkpoint(15,-643);
  for(const [near,far,side] of [[-652,-676,1],[-690,-714,-1]]){
    const x=3.6*side;
    suspension({near,far,group:15,x,boards:[['ice',near-1,far+1]]});
    suspension({near,far,group:15,x:-x,boards:[
      ['split',near-1,near-7],['split',near-9,near-15],['split',near-17,near-23],
    ]});
    frost(15,near-12,x+1.15*side,'Weavers’ outer knot · take the inside of the ice');
    trail(15,'Inside thread',x-side,[near+2,near-3,near-8,near-13,near-18,near-22],FROZEN_BOARD_GLAZE);
    trail(15,'Loose thread',-x,[near+2,near-4,near-12,near-20]);
  }
  landing(15,'Shuttle island',-683,14,17.6);
  guard(15,'Spin-only patrol guarding the east loom','spiker',3.9,-683,.95,2.3);
  cache(15,'Shuttle island · west edge',-5.6,-683,[3,2,1]);
  cache(15,'Shuttle island · beyond the patrol',5.8,-683,[3,2]);
  landing(15,'Foundry approach',-724,20,15);

  // Ring the bell. A running bounce reaches the high switch, and its own
  // kick sends the rider onto the first set of newly solid steel lids.
  // Both the arrow and bell are above the court so a miss is recoverable.
  checkpoint(16,-721);
  add({t:'crate',kind:'metalbounce',p:[0,0,-727],grp:16,nm:'Bell spring'});
  add({t:'crate',kind:'bang',p:[0,3.4,-732.15],grp:28,nm:'Foundry bell'});
  fruit(16,0,1.2,-727,'Spring to the bell');
  fruit(16,0,4.6,-730.5,'Ring the bell from above');
  const pitch=LEGACY_CRATE_SIZE;
  for(const [x,y,z] of [[-1.1,1.3,-738.5],[1.1,.55,-743]]){
    for(const i of [-1,0,1])for(const j of [-1,0,1])
      add({t:'crate',kind:'metal',p:[x+i*pitch,y-CRATE_SIZE,z+j*pitch],outline:true,grp:28,nm:'Bell stepping stones'});
    fruit(16,x,y,z,'Step across the steel');
  }
  landing(16,'Lock keeper’s court',-753,14);
  reveal(26,'Unlock the opposite cargo',-3.4,-750);
  cache(26,'Lock keeper’s cargo',3.3,-755,[4,3,2],'outline');

  // Break the seal. The spring bed extends one row past each lip of the
  // strapped sheet. An early slam still catches an arrow, and the longer
  // steel landing receives that shorter flight flush with the far bank.
  for(const i of [-1,0,1]){
    const x=i*pitch;
    for(const j of [-2,-1,0,1,2]){
      const z=-766+j*pitch;
      add({t:'crate',kind:'metalbounce',p:[x,-CRATE_SIZE,z],grp:16,nm:'Press springs'});
      if(Math.abs(j)<=1)
        add({t:'crate',kind:'wood',strapped:true,p:[x,pitch-CRATE_SIZE,z],grp:16,nm:'Breakaway seal'});
    }
    for(const j of [-1.5,-.5,.5,1.5])
      add({t:'crate',kind:'metal',p:[x,-CRATE_SIZE,-774+2*CRATE_SIZE+j*pitch],grp:16,nm:'Press runout'});
  }
  for(const [y,z] of [[0,-759],[1.2,-766],[3.2,-769.5],[1.6,-773]])
    fruit(16,0,y,z,'Slam the seal and ride the springs');

  // Light the fuse. Stomp the near end and retreat into the clear centre
  // of the yard. The blast bends left, trips the outboard switch and
  // reveals a bank of arrows aimed at the high steel catch on the right.
  landing(16,'Fuse yard',-781,14);
  guard(16,'Lookout above the west stores','airlane',-3.5,-777,1.25,2.25);
  cache(16,'West powder store',-4.5,-781,[3,2]);
  cache(16,'East powder store',4.5,-778.5,[3,2,1]);
  for(const [x,z] of [[1.4,-782.5],[0,-784.85],[-1.4,-787.2]])
    add({t:'crate',kind:'tnt',p:[x,0,z],grp:16,nm:'Foundry fuse'});
  add({t:'crate',kind:'bang',p:[-2.8,.65,-789.55],grp:29,nm:'Blast switch'});
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
    add({t:'crate',kind:'metalbounce',outline:true,p:[-.9+i*pitch,-CRATE_SIZE,-792.5+j*pitch],grp:29,nm:'Fuse yard launch pad'});
    add({t:'crate',kind:'metal',outline:true,p:[1.6+i*pitch,2-CRATE_SIZE,-798.65+j*pitch],grp:29,nm:'High catch'});
  }
  fruit(16,1.4,1.2,-782.5,'Light the fuse');
  fruit(16,-.9,0,-792.5,'Ride the arrows');
  fruit(16,.3,3.5,-795.3,'Carry right');
  fruit(16,1.6,2,-798.65,'High catch');
  landing(16,'Stone tide landing',-810,18,14,true);
  cache(16,'Portico stores',-3,-806,[4,3]);

  checkpoint(17,-810);
  // Stagger the crosswise slides so their paths overlap at the centre.
  for(const [i,z] of [-825,-837].entries()){
    add({t:'mover',p:[0,0,z],s:[5.4,.8,9],axis:'x',amp:1.9,speed:1.15,phase:i*Math.PI,
      tex:'coast-stone',color:'#ded6bf',grp:17,nm:'Wandering carved stone'});
    fruit(17,0,0,z,'Shared line of the wandering stones');
  }
  landing(17,'Frost bell',-850,14,12.8);
  guard(17,'Patrol between the stones and the ice','grunt',.7,-850,1.65,2.4);
  cache(17,'Frost bell stores',3.6,-849,[3,2,1]);
  cache(17,'Behind the bell',-3.4,-853,[3,2]);
  suspension({near:-857,far:-882,group:17,boards:[['ice',-859,-873],['split',-875,-881,1.2]]});
  frost(17,-865,1.1,'Frost bell · exit left before the split boards');
  trail(17,'Carry left into the split boards',-1.05,[-856,-861,-866,-871,-878]);
  landing(17,'Bell tower approach',-891,18,14);
  cache(17,'Bell tower approach cache',-3.6,-889,[4,3]);

  checkpoint(18,-891);
  suspension({near:-900,far:-923,group:18,boards:[['split',-902,-910],['timber',-912,-921]]});
  trail(18,'Across the loose joists',0,[-906,-914,-919]);
  landing(18,'Bell tower',-930,14,14,true);
  guard(18,'Spin-only watch at the bell','spiker',0,-932,1.3,1.85);
  cache(18,'Bell ringer’s chest',3.1,-927,[3,2]);
  cache(18,'Under the belfry',-3,-933,[3,2,1]);
  suspension({near:-937,far:-961,group:18,boards:[['timber',-939,-945],['split',-947,-953],['split',-955,-960]]});
  trail(18,'Break away from the bell tower',0,[-942,-950,-957]);
  landing(18,'Wind summit',-971,20,14,true);
  cache(18,'Summit back row',-3,-966,[4]);
  cache(18,'Summit departure',3,-976,[4,3]);

  // The upper belfries sit to the right of the original through-line.
  // Ride straight across, or drop from the first ledge to collect the main
  // tower's boxes and use the side cloud to climb back up beyond the arch.
  trail(18,'Turn east for the belfries',3.8,[-896,-899]);
  cloud(18,'Lower belfry step',6.2,1.05,-903.2,5.4,4.8);
  cloud(18,'Upper belfry step',10.1,2.1,-909.8,5.6,5);
  island({group:18,name:'East belfry',x:12.8,y:3.15,z:-920,d:13,w:10.8,arch:false});
  cache(18,'Belfry drop',10.1,-924,[3],'wood',3.15);
  cloud(18,'Climb back from the bell tower',9.4,1.55,-934.4,4.2,3.2);
  island({group:18,name:'Far belfry',x:12.8,y:3.15,z:-942,d:11,w:10.8,arch:false});
  cache(18,'Belfry return',10.1,-939.5,[3],'wood',3.15);
  add({t:'rail',p:[12.8,4,-924],pts:[[0,0],[0,-3,1,0],[0,-7.5,2,1],[0,-12,2,0],[0,-15]],
    grp:18,nm:'Belfry wire'});
  for(const z of [-924,-939])add({t:'decor',dkind:'coastpillar',p:[12.8,-5.85,z],s:[.68,9,.68],
    solid:false,grp:18,nm:'Belfry wire anchor'});
  trail(18,'Line up on the belfry wire',12.8,[-917,-921],3.15);
  for(const [z,y] of [[-926,4],[-929.5,4.7],[-933.5,4.7],[-937,4]])fruit(18,12.8,y,z,'Ride above the bell tower');
  trail(18,'Return to the wind summit',12.8,[-943,-946],3.15);
  cloud(18,'Return from the belfries',10.1,2.1,-951.25,5.6,5);
  cloud(18,'Descent to the summit',6.1,1.05,-957.5,5.4,5);

  // The last 488 m are ridden. Straight ends on the bent rails face the
  // receiving arch even if a rider leaves without a steering correction.
  checkpoint(19,-971);
  landing(19,'East wind receiver',-1041,20,14.4);
  checkpoint(20,-1040);
  landing(20,'Sun gate',-1106,26,14,true);
  checkpoint(21,-1109);
  landing(21,'Confluence',-1184,22,15);
  checkpoint(22,-1183);
  landing(22,'Meltwater lock',-1253,22,14.8);
  checkpoint(23,-1251);
  landing(23,'Swallow’s rest',-1325,24,14,true);
  checkpoint(24,-1325);
  landing(24,'Dawn court',-1391,24,14.8);
  checkpoint(25,-1388);
  landing(25,'Daybreak observatory',-1453,22,14,true);
  // At the fork both wires need to be closer than the grindable runway
  // edges, even when the boards dip under a rider entering at full speed.
  for(const [near,far,group,width] of [[-981,-996,19,7],[-1119,-1138,21,9.2],[-1264,-1280,23,7]])
    suspension({near,far,group,width,runway:true,boards:[['timber',near,far]]});

  for(const {name,near,far,group,x,bow,lift} of SKY_HEIGHTS_RAILS){
    const pts:NonNullable<CustomComponent['pts']>=[];
    for(let i=0;i<=24;i++){
      const t=i/24, u=Math.max(0,Math.min(1,(t-.125)/.75));
      const hill=Math.sin(Math.PI*u)**2;
      // Bring the two forks back within reach of the same checkpoint.
      const converge=Math.max(0,u*2-1);
      const dx=bow*(group===23?Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u):hill)
        -x*.7*converge*converge*(3-2*converge);
      const dz=(far-near)*t;
      pts.push([dx,dz,0,lift*hill]);
      if(i%3===1)fruit(group,x+dx,.85+lift*hill,near+dz,name);
    }
    add({t:'rail',p:[x,.85,near],pts,grp:group,nm:name+' · high wire'});
    if(group===21)trail(group,name+' fork',x,[-1122,-1127,-1132]);
    for(const [dx,dz] of [pts[0],pts[pts.length-1]])add({t:'decor',dkind:'coastpillar',p:[x+dx,-9,near+dz],s:[.68,9,.68],
      solid:false,nm:name+' · carved rail anchor',grp:group});
  }

  for(const {name,group,runup,takeoff,landing,kicker} of SKY_HEIGHTS_FLIGHTS){
    const toe=takeoff+8;
    if(group===22){
      // A restart needs a few metres of dry purchase before the frozen chute.
      suspension({near:runup,far:toe,group,runway:true,width:4.6,
        boards:[['timber',runup,-1203],['ice',-1203,toe]]});
      trail(group,'Line up on the frost',0,[-1201,-1207,-1213]);
    }else if(group===20){
      cloud(group,'Sunward cloud runway',0,0,(runup+toe)/2,7,runup-toe);
    }else suspension({near:runup,far:toe,group,width:7,runway:true,boards:[['timber',runup,toe]]});
    add({t:'ramp',p:[0,0,takeoff+4],len:8,rise:kicker,w:7,tex:'coast-stone',color:'#d6cfb8',
      nm:name+' · flight lip',grp:group});
    for(let j=0;j<=4;j++)fruit(group,0,kicker+Math.sin(j*Math.PI/4)*1.8,
      takeoff+(landing-takeoff)*j/4,name+' · flight');
  }
  const boards:SkySpan['boards']=[];
  for(let i=0;i<6;i++)boards.push(['split',-1337-i*7,-1344-i*7,1.25-i*.07]);
  suspension({near:-1337,far:-1379,group:24,width:5,boards});
  trail(24,'Keep the board rolling',0,[-1340,-1347,-1354,-1361,-1368,-1375]);

  // Pull off the board line for the caches, or keep the run-up clear and
  // continue through. The last green switch is left of the final arch.
  cache(19,'Bank after the bend',3.8,-1043,[4,3]);
  guard(19,'Spring shell at the east wind stash','turtle',-3,-1041,.7,1.4);
  cache(19,'Shell guard’s prize',-4.6,-1043,[3,2,1],'life');
  cache(20,'Sun gate near side',-3.2,-1101,[4,3]);
  cache(20,'Sun gate far side',3.2,-1113,[4]);
  cache(21,'West fork reward',-4.4,-1183,[4,3]);
  cache(21,'East fork reward',4.4,-1183,[4,3]);
  reveal(27,'Meltwater lock key',3.6,-1249);
  cache(27,'Meltwater lock cargo',-3.6,-1256,[4,3,2],'outline');
  cache(23,'Swallow’s rest',-3.15,-1320,[4]);
  cache(23,'Beside the falling causeway',3.15,-1330,[4,3]);
  guard(24,'Crab guarding the dawn court','grunt',3,-1393,.6,1.9);
  cache(24,'Dawn court guarded cache',4.6,-1394,[3,2,1]);
  cache(24,'Daybreak launch supplies',-3.8,-1398,[4]);
  cache(25,'Observatory last delivery',3.1,-1454,[4,3]);

  // Soft banks sit well below the route. The basalt needles alternate sides
  // at the inclined rails, leaving the active wire visible against the sky.
  for(const [i,z] of [-503,-540,-580,-620,-664,-701,-739,-782,-825,-866,-905,-951,
    -991,-1023,-1065,-1095,-1139,-1165,-1207,-1234,-1278,-1306,-1356,-1397,-1433,-1457].entries()){
    const side=i%2?1:-1;
    add({t:'platform',p:[side*(14+i%3),-6.09-i%4,z],s:[19+i%4,.18,14],tex:'solid',solid:false,
      cloudRoad:true,seed:45733+i*1349,nm:'Cloud sea under the heights',grp:12});
    if(i%3===1)continue;
    const x=-side*(16+i%5);
    add({t:'decor',dkind:'coastspire',p:[x,-42,z],s:[10,45+i%7,11],yaw:z,
      color:'#dbe6eb',solid:false,grp:7,nm:'High needle'});
    add({t:'decor',dkind:'coastv2buttress',p:[x,-105,z],s:[14,76,14],yaw:z,
      color:'#d0dfe4',solid:false,grp:7,nm:'Needle root'});
  }

  // The second kick off the bell peaks over 7 m above the yard. Ease
  // back on the two banks and follow the rider vertically through the
  // foundry, keeping the landing in frame without steering the controls.
  add({t:'camnode',cameraView:true,cameraPresentationOnly:true,grp:16,nm:'Foundry spring view',
    p:[0,4,-761],s:[36,36,94],radius:10,cameraPosition:[0,8,-753],cameraTarget:[0,2,-761],
    cameraFollowDistance:9.5,cameraFollowTargetHeight:1.65,cameraFollowAcross:.55});
}
