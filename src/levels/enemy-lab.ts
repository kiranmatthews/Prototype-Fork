import type { LabLesson } from '../enemies/types';
import type { CustomComponent, CustomGroup, CustomLevelData, EnemyKind } from '../level';
import { BOARD_OPPONENTS, ENEMY_ROSTER } from '../enemies/catalog';
import { BAY_ATMOSPHERE, bayBoardwalk, bayPalm, bayProp } from './banana-bay-theme';

/** The first encounter with each role owns its approach. The menu and URL
 * use these same entries, including the dry approaches to the water lessons. */
export interface LabApproach {
  kind:LabLesson;
  name:string;
  family:string;
  x:number;
  distance:number;
  mounted?:boolean;
}
export const LAB_APPROACHES:LabApproach[]=[];

/** One uninterrupted wharf. The centre is the lesson, the two outside lanes
 * are the bypass. Each checkpoint gives a clear look at the next family
 * before it can attack. Nothing here is needed for campaign completion. */
function enemyLab(): CustomLevelData {
  const components: CustomComponent[] = [];
  const groups: CustomGroup[] = [
    { id: 70, nm: 'Training wharf', editorOnly: true },
    { id: 80, nm: 'Lagoon and landmarks', editorOnly: true },
  ];
  const end = 1340;
  const deck = bayBoardwalk([[0,0,9],[0,0,-557]], 12, 'The training wharf', 70);
  components.push({...deck, seed: 898, rails:false, supportBaseY:-4.5, baySpacing:5.6});
  components.push({ t:'pit', p:[0,-3.35,-end/2], s:[65,.7,end+50], invisible:true, nm:'Below the pier', grp:70 });

  let grp=0, family='';
  function station(distance:number, name:string, boards=false):void {
    grp++;family=name;
    groups.push({id:grp,nm:name,editorOnly:true});
    if (distance) components.push({t:'checkpoint',p:[0,0,-distance],grp,nm:name,boards:boards||undefined});
    for (const side of [-1,1]) {
      components.push(bayProp('baylamp',[side*5.8,0,-distance],[.74,4.15,.73],side*90,name));
      components.push(bayProp('baybox',[side*5.92,-.05,-distance-2.5],[2.6,1.02,1.14],side*90,'Planter'));
    }
  }
  function enemy(kind:EnemyKind, distance:number, x=0, props:Partial<CustomComponent>={},
      approach=distance-12, lane=0):void {
    const {name,range,speed}=ENEMY_ROSTER[kind];
    if(!LAB_APPROACHES.some(a=>a.kind===kind))LAB_APPROACHES.push({
      kind,name,family,x:lane,distance:approach,mounted:kind==='roadblock'||kind==='sideswipe'||kind==='railRider',
    });
    components.push({t:'enemy',p:[x,0,-distance],foe:kind,range,speed,grp,nm:name,...props});
  }
  function box(distance:number,x:number,kind:CustomComponent['kind']='wood'):void {
    components.push({t:'crate',p:[x,0,-distance],kind,grp,nm:'Practice target'});
  }
  function trail(distance:number,x:number,high=0):void {
    for (let i=-2;i<=2;i++) components.push({
      t:'wumpa',p:[x,.93+high*(1-i*i/4),-distance-i*1.7],grp,nm:'Optional line',
    });
  }

  station(0,'First contact');
  enemy('grunt',14,0,{range:2.25,speed:2.25},0);
  box(21,0);
  enemy('spiker',31,0,{range:2.7,speed:2.2},22.6);
  enemy('turtle',48,0,{range:2.15});
  // Two payoffs for the same hit. Ride the pad to the high fruit or
  // give it a fresh spin, aimed down the middle at the wooden box.
  for (const side of [-1,1]) {
    components.push({t:'wumpa',p:[0,.93,-48 + side*3.4],grp,nm:'Spring approach'});
    components.push({t:'wumpa',p:[0,3.45,-48 + side*1.55],grp,nm:'Spring rebound'});
  }
  for (const y of [5.7,7.65,10.65])
    components.push({t:'wumpa',p:[0,y,-48],grp,nm:'Held spring bounce'});
  box(54,0);

  station(61,'Armour and angles');
  enemy('stompOnly',76,0,{range:2.1,wake:10,phase:.9});
  trail(76,0,2.2);
  enemy('guard',94);
  trail(94,2.4);
  enemy('guard',111,2.1,{range:1.25});
  trail(111,-2.4);

  station(125,'Read the windup');
  enemy('shover',139);
  enemy('striker',156,0,{wake:10});
  LAB_APPROACHES.push({kind:'patrolGroup',name:'Patrol · group',family,x:0,distance:167});
  for(const side of [-1,1])enemy('striker',177,side*2.6,{range:8,wake:10});
  enemy('striker',180.5,0,{range:8,wake:10});
  // A breakable flank to cut sight, with room on either side.
  box(165,2.75);
  box(165,3.902);
  enemy('slider',201,0,{range:2.8,wake:10,phase:2},190.75);
  trail(201,0);

  station(222,'Change height');
  enemy('airlane',236,0,{range:3.6});
  enemy('dropper',255);
  enemy('pulse',275);
  enemy('shover',292,-1.8);
  trail(292,3.25);

  station(306,'Fold and pass');
  enemy('spinner',321);
  enemy('sweeper',338,0,{range:2.8});
  trail(338,-3.9);

  station(353,'Watch the muzzle');
  // On the left, bowl the first walker through the second into cover.
  // A straight approach to the sentry is still clear down the centre.
  for(const d of [363,367]) enemy('grunt',d,-3.652,{range:0,speed:0,yaw:90});
  box(371,-2.5);
  box(371,-3.652);
  // Preload the tracking beat so a sustained run still meets the shot.
  enemy('sentry',388,1.1,{wake:16,phase:1.15},371.5);
  // A pair of low boxes can shelter the left lane against direct fire.
  // The same cover on the right is no protection from the arc.
  box(381,-1.25);box(381,-2.402);
  enemy('mortar',413,-1.2,{wake:19,phase:.7},394);
  box(406,1.25);box(406,2.402);
  trail(407,-2.5);

  station(426,'Carry and chase');
  // Approach the actual crate first. The first spin breaks the wood and
  // the recoil makes room for a second deliberate attack.
  enemy('carrier',439,0,{range:2.1,yaw:90,wake:10,carry:'wood'},428);
  // A different payload changes the same carrier's behaviour.
  enemy('carrier',457,0,{range:2.1,yaw:90,wake:9,carry:'tnt'});
  station(472,'Ride and roll');
  // Stay on the planks to pass either lesson. The ramp gives a short
  // run-up to the moving spine for players practising a grind catch.
  // Leave the two grindable approach edges outside the centre catch.
  components.push({t:'ramp',p:[0,0,-481],w:5.5,len:5,rise:1.1,tex:'plank',grp,nm:'Spine approach'});
  components.push({t:'platform',p:[0,.55,-484.6],s:[5.5,1.1,2.4],tex:'plank',grp,nm:'Jump onto the spine'});
  LAB_APPROACHES.push({kind:'grindosaurus',name:BOARD_OPPONENTS.grindosaurus.name,family,x:0,distance:473.4});
  components.push({t:'grindosaurus',p:[0,0,-491],yaw:90,range:2.35,speed:1.5,coverage:.65,grp,nm:'Moving grind rail'});
  for(const d of [488,490,492,494])components.push({t:'wumpa',p:[0,3.17,-d],grp,nm:'Spine line'});
  components.push({t:'vertramp',p:[0,.04,-521],vkind:'half',len:23,w:3.25,rise:2.75,
    tex:'pavement',color:'#78c5cf',grp,nm:'Rolling lane'});
  enemy('airlane',521,0,{range:2.6,aloft:true,p:[0,3.09,-521]});
  station(543,'Still waters');
  // The ramps keep the swimming lane continuous at both ends. Outside
  // walkways let players watch a complete circuit before taking the plunge.
  for (const side of [-1,1]) {
    const x=side*4.95;
    components.push({...bayBoardwalk([[x,0,-557],[x,0,-582]],2.1,'Poolside',70),
      rails:false,seed:903,supportBaseY:-4.5,baySpacing:5});
  }
  components.push({t:'platform',p:[0,-3.3,-569.5],s:[7.8,1,25],tex:'pavement',grp,nm:'Pool floor'});
  for(const side of [-1,1]) components.push({t:'ramp',p:[0,-2.8,-569.5+side*9.5],
    yaw:side===1?180:0,w:7.8,len:6,rise:2.8,tex:'pavement',grp,nm:'Pool ramp'});
  components.push({t:'mesh',p:[0,-.24,-569.5],vertices:[-3.9,0,-12.1,3.9,0,-12.1,3.9,0,12.1,-3.9,0,12.1],
    indices:[0,2,1,0,3,2],solid:false,vert:false,materialStyle:'water',swimDepth:3,
    opacity:.65,tex:'solid',color:'#2babc7',grp,nm:'Training pool'});
  enemy('skimmer',569.5,0,{p:[0,-.24,-569.5],range:2.82,speed:2.7,aloft:true},550);
  trail(569.5,0,1.35);
  components.push({...bayBoardwalk([[0,0,-582],[0,0,-end]],12,'Last pier',70),
    rails:false,seed:899,supportBaseY:-4.5,baySpacing:5.6});

  station(590,'Crossfire and cover');
  enemy('burst',608,1.1,{wake:16,phase:1.3},591.5);
  box(601,2.2);
  enemy('guard',630,-1);
  enemy('striker',633,2.8,{range:1.35});
  trail(625,-2.65);

  station(647,'Read the armour');
  enemy('shutters',663,0,{cycle:3.2,wake:14,phase:2.2,range:3.4},648.5);
  trail(663,0,1.85);
  enemy('press',683,0,{range:1.85,wake:10,phase:1.4});
  trail(683,0,3.1);
  enemy('duelist',703,0,{},689);
  trail(703,2.4);

  station(718,'Commit and evade');
  // The gun faces down the pier, away from the spawn. Its tracking
  // ring stays live when the board passes behind it.
  LAB_APPROACHES.push({kind:'sentry360',name:'Direct fire · 360°',family,x:0,distance:720});
  enemy('sentry',737,-1.1,{yaw:180,wake:16,phase:1.15,omni:true,nm:'Direct fire · 360°'});
  box(732,-2.05);box(732,-3.202);
  trail(736,2.65);
  enemy('intercept',762,0,{wake:16},753.5);
  trail(762,-2.6);
  enemy('runner',782,1.65,{yaw:90,wake:18},766,1.65);
  trail(789,1.65);

  station(805,'Cross the arc');
  enemy('bounder',823,0,{wake:15,phase:2.25},807);
  trail(823,0);
  enemy('pounce',847,0,{wake:19},830);
  trail(847,2.8);
  enemy('swoop',874,0,{wake:21},855);
  trail(874,-2.6);

  station(890,'Read the shot');
  enemy('disc',912,-.85,{wake:19},892,-.85);
  box(904,1.5);box(904,2.652);
  trail(906,-.85);
  enemy('seeker',942,1.25,{wake:20},921);
  box(934,-2.1);
  trail(938,-3.3);

  station(956,'Cross the line');
  enemy('cable',974,-2.8,{wake:16},958);
  trail(974,1.65);
  LAB_APPROACHES.push({kind:'laser360',name:'Laser beam · 360°',family,x:0,distance:980});
  enemy('burst',998,1.1,{yaw:180,wake:16,phase:1.3,omni:true,nm:'Laser beam · 360°'});
  box(991,2.2);
  trail(998,-2.85);

  station(1014,'Stop the source');
  enemy('nest',1034,0,{wake:18},1016);
  trail(1034,2.7);
  enemy('fuse',1058,0,{wake:17},1041);
  // Choose between a pair of previously learned encounters.
  enemy('shutters',1077,-2.3,{range:1,cycle:3.2,wake:15});
  enemy('bounder',1079,2.3,{range:1.35,speed:2.2,wake:16});
  trail(1076,0);
  station(1093,'Read the route');
  // The inside of the circuit is a safe place to stop and watch.
  enemy('orbit',1110,0,{wake:17},1094.5);
  trail(1110,0);
  station(1119.5,'Board control',true);
  // A full runway to build speed. The side lanes stay clear beyond the
  // fixed reach of each attacker, including during its return trip.
  enemy('roadblock',1143,0,{range:2.45},1121);
  // Lift the pickup arc clear of the bar. Look across its low ends so
  // the extension stays visible alongside the skater on a direct run.
  for(const [d,y] of [[1140,2],[1141.5,2.74],[1143,3],[1144.5,2.74],[1146,2]])
    components.push({t:'wumpa',p:[0,y,-d],grp,nm:'Ollie over the bar'});
  components.push({t:'camnode',cameraView:true,cameraPresentationOnly:true,
    p:[0,4,-1136],s:[46,48,52],radius:13,grp,nm:'Board blocker approach',
    cameraPosition:[2,4.45,-1128.35],cameraTarget:[0,0,-1136],
    cameraFollowDistance:9.4,cameraFollowTargetHeight:2,cameraFollowLead:.22,cameraFov:58});
  station(1157.5,'Keep your line',true);
  enemy('sideswipe',1180,2.6,{range:3.6,yaw:180},1159);
  // Both skaters share the shot before the cut. The extra room to the
  // right keeps the shoulder visible in portrait while the rider paces.
  components.push({t:'camnode',cameraView:true,cameraPresentationOnly:true,
    p:[0,4,-1183],s:[46,48,52],radius:12,grp,nm:'Shoulder check approach',
    cameraPosition:[0,5.3,-1174.3],cameraTarget:[0,0,-1183],
    cameraFollowDistance:10.75,cameraFollowTargetHeight:1.8,cameraFollowLead:.29,cameraFov:58});
  trail(1180,-2.2);

  // Jump, stay low, then choose the side the stream has already swept.
  // Keep the outside lane open for players who want to watch a full cycle.
  station(1195,'Choose your height');
  enemy('crossing',1214,0,{range:2.85,wake:12,phase:.95},1198);
  trail(1214,0,2.85);
  enemy('antiAir',1237,0,{wake:14},1222);
  trail(1237,0);
  enemy('jet',1260,0,{wake:14.5},1244);
  box(1256.7,2.1);
  trail(1260,-2.6);
  station(1265.5,'Hold the grind',true);
  // A clear straight line on both sides lets a runner watch the encounter.
  // The rider sits at the height of the rail and recognises that rail alone.
  components.push({t:'rail',p:[0,.8,-1295],len:38,yaw:0,grp,nm:'Practice grind'});
  // Start directly behind the rail for the catch, then ease round to
  // separate the moving buffer from the player's head and balance meter.
  components.push({t:'camnode',cameraView:true,cameraPresentationOnly:true,
    p:[0,4,-1300],s:[46,48,56],radius:14,grp,nm:'Rail rider approach',
    cameraPosition:[2.7,4.75,-1292],cameraTarget:[0,0,-1300],
    cameraFollowDistance:9.7,cameraFollowTargetHeight:2.15,cameraFollowLead:.24,cameraFov:56});
  enemy('railRider',1303,0,{p:[0,.8,-1303],aloft:true},1267);
  for(const d of [1278,1281,1284,1287,1290,1306,1309,1312])
    components.push({t:'wumpa',p:[0,1.74,-d],grp,nm:'Grind line'});
  components.push({t:'gate',p:[0,0,-(end-7)],grp,nm:'End of the wharf'});

  // Offset headlands leave open water beside the wharf and keep every
  // player approach clear. These are existing full-resolution scenery assets.
  for(let i=0;i<Math.ceil((end+5)/27);i++){
    const side=i%2?1:-1, x=side*(14+i%3*2.6), z=5-i*27, height=5.3+i%4*.83;
    components.push(bayProp('sunnycliff',[x,-4.6,z],[14,height,17],i*39,'Sandstone islet'));
    components.push(...bayPalm([x,.7*height-4.15,z],.95+i%4*.12,side<0?15:160));
    components.push(bayProp('sunnyhibiscus',[x-side*3,.72*height-4.35,z+1.5],[4.6,3.8,4.4],i*27,'Flowering ledge'));
    if(i%3===0)components.push(bayProp('sunnycliff',[-side*32,-6,z-8],[19,20+i%5,21],i*51,'Distant sea stack'));
  }
  components.push(bayProp('baytownmatte',[0,-26,-end-73],[220,72,.02],0,'Town beyond the finish'));
  return {
    v:1, name:'Enemy Lab', spawn:[0,.12,0], killY:-12, components, groups,
    sky:'coast', jungleStyle:'painterly', jungleDepthFade:false, keepPlayFog:true,
    atmosphere:{...BAY_ATMOSPHERE,fogNear:53,fogFar:156,drawDistance:185},
    cameraRig:{camHeight:5.1,camDist:7.65,camPitch:22.5,camFov:58}, cameraLookAhead:5,
    ocean:{look:'sunny-beach',geometryVersion:2,p:[-85,-3.1,-630],length:1480,seaward:1,width:210,overlap:8,
      longitudinalSegments:190,lateralSegments:72,sourceCoordinates:'three',shoreGeometry:'ground',
      shore:[[0,650,1,0],[0,325,1,0],[0,0,1,0],[0,-325,1,0],[0,-650,1,0]],extendTails:true},
  };
}
export const ENEMY_LAB_LEVEL=enemyLab();
