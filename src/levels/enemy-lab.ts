import type { CustomComponent, CustomGroup, CustomLevelData, EnemyKind } from '../level';
import { ENEMY_ROSTER } from '../enemies/catalog';
import { BAY_ATMOSPHERE, bayBoardwalk, bayPalm, bayProp } from './banana-bay-theme';

/** One uninterrupted wharf. The centre is the lesson, the two outside lanes
 * are the bypass. Each checkpoint gives a clear look at the next family
 * before it can attack. Nothing here is needed for campaign completion. */
function enemyLab(): CustomLevelData {
  const components: CustomComponent[] = [];
  const groups: CustomGroup[] = [
    { id: 70, nm: 'Training wharf', editorOnly: true },
    { id: 80, nm: 'Lagoon and landmarks', editorOnly: true },
  ];
  const end = 476;
  const deck = bayBoardwalk([[0,0,9],[0,0,-end]], 12, 'The training wharf', 70);
  components.push({...deck, seed: 898, rails:false, supportBaseY:-4.5, baySpacing:5.6});
  components.push({ t:'pit', p:[0,-3.35,-end/2], s:[65,.7,end+50], invisible:true, nm:'Below the pier', grp:70 });

  let grp=0;
  function station(distance:number, name:string):void {
    grp++;
    groups.push({id:grp,nm:name,editorOnly:true});
    if (distance) components.push({t:'checkpoint',p:[0,0,-distance],grp,nm:name});
    for (const side of [-1,1]) {
      components.push(bayProp('baylamp',[side*5.8,0,-distance],[.74,4.15,.73],side*90,name));
      components.push(bayProp('baybox',[side*5.92,-.05,-distance-2.5],[2.6,1.02,1.14],side*90,'Planter'));
    }
  }
  function enemy(kind:EnemyKind, distance:number, x=0, props:Partial<CustomComponent>={}):void {
    const {name,range,speed}=ENEMY_ROSTER[kind];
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
  enemy('grunt',14,0,{range:2.25,speed:2.25});
  box(21,0);
  enemy('spiker',31,0,{range:2.7,speed:2.2});
  enemy('turtle',48,0,{range:2.15});
  trail(48,0,2.55);

  station(61,'Armour and angles');
  enemy('ironback',76,0,{range:2.1});
  trail(76,0,2.2);
  enemy('snapper',94);
  trail(94,2.4);
  enemy('burrower',111);
  trail(111,-2.4);

  station(125,'Read the windup');
  enemy('grunt',139,0,{tex:'tribal-weave',range:3.3,speed:2.4,nm:'Tribal guardian'});
  enemy('moa',156);
  enemy('hunter',176,0,{range:5.5});
  // A breakable flank to cut sight, with room on either side.
  box(171,2.75);
  box(171,3.902);
  enemy('charger',201,0,{range:7,yaw:90,wake:21});
  trail(201,-3.3);

  station(222,'In the air');
  enemy('hopper',236,0,{range:3.6});
  enemy('pouncer',255,0,{range:5.3});
  enemy('floater',275,0,{range:3.2,wake:16});
  enemy('diver',292,0,{range:3.2});
  trail(292,3.25);

  station(306,'Fold and pass');
  enemy('spinner',321);
  enemy('sweeper',338,0,{range:2.8});
  trail(338,-3.9);

  station(353,'Watch the muzzle');
  // On the left, bowl the first crab through the second into cover.
  // A straight approach to the sentry is still clear down the centre.
  for(const d of [363,367]) enemy('grunt',d,-3.652,{range:0,speed:0,yaw:90});
  box(371,-2.5);
  box(371,-3.652);
  enemy('sentry',388,1.1);
  enemy('mortar',413,-1.2);
  trail(407,2.5);

  station(426,'Cargo and surf');
  enemy('carrier',439,0,{range:3.35,carry:'wood'});
  // Both ends of the leap lie beyond the gunwales. The back just clears
  // the planks at the apex, and the spout is in open water at either end.
  enemy('leaper',456,0,{p:[0,1.32,-456],range:8.6,amp:4.42,cycle:2.7});
  components.push({t:'gate',p:[0,0,-469],grp,nm:'End of the wharf'});

  // Offset headlands leave open water beside the marlin and keep every
  // player approach clear. These are existing full-resolution scenery assets.
  for(let i=0;i<17;i++){
    const side=i%2?1:-1, x=side*(14+i%3*2.6), z=5-i*27, height=5.3+i%4*.83;
    components.push(bayProp('sunnycliff',[x,-4.6,z],[14,height,17],i*39,'Sandstone islet'));
    components.push(...bayPalm([x,.7*height-4.15,z],.95+i%4*.12,side<0?15:160));
    components.push(bayProp('sunnyhibiscus',[x-side*3,.72*height-4.35,z+1.5],[4.6,3.8,4.4],i*27,'Flowering ledge'));
    if(i%3===0)components.push(bayProp('sunnycliff',[-side*32,-6,z-8],[19,20+i%5,21],i*51,'Distant sea stack'));
  }
  components.push(bayProp('baytownmatte',[0,-6,-549],[220,72,.02],0,'Town beyond the finish'));
  return {
    v:1, name:'Enemy Lab', spawn:[0,.12,0], killY:-12, components, groups,
    sky:'coast', jungleStyle:'painterly', jungleDepthFade:false, keepPlayFog:true,
    atmosphere:{...BAY_ATMOSPHERE,fogNear:53,fogFar:156,drawDistance:185},
    cameraRig:{camHeight:5.1,camDist:7.65,camPitch:22.5,camFov:58}, cameraLookAhead:5,
    ocean:{look:'sunny-beach',geometryVersion:2,p:[-85,-3.1,-233],length:650,seaward:1,width:210,overlap:8,
      longitudinalSegments:120,lateralSegments:72,sourceCoordinates:'three',shoreGeometry:'ground',
      shore:[[0,325,1,0],[0,160,1,0],[0,0,1,0],[0,-160,1,0],[0,-325,1,0]],extendTails:true},
  };
}
export const ENEMY_LAB_LEVEL=enemyLab();
