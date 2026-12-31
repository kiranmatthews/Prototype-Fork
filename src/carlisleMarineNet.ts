import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { marineNetBounds } from './trampolineSurface';

type P = [number, number, number];
/** Measured centres of the eight holes in the complete P1 housing, in bbox units.
 * X/Z are centred; Y is measured from its foot. The housing is asymmetric. */
export const MARINE_NET_EYES: readonly P[] = [
  [-.3788,.87,-.2593],[-.3788,.87,.2495],[.4305,.87,-.2436],[.4281,.87,.2417],
  [-.1667,.87,-.4462],[.1643,.87,-.4462],[-.1259,.87,.4374],[.2026,.87,.4462],
];
export const marineFrameHeight = (w:number,d:number) => Math.min(1.55,Math.min(w,d)*.105);
/** Where a net is hung when it is not in Carlisle's housing: its rope opening (deck-local metres), its eight
 * lashing points (in the same box units as MARINE_NET_EYES: two on each side, -X first, then +X, -Z, +Z) and
 * how far out its corner guys are tied (metres from the middle, across and along). */
export interface MarineNetLayout {
  /** Names the layout: nets of one size, style and layout share their ropes. */
  key:string;
  bounds:[number,number,number,number];
  eyes:readonly P[];
  corners:[number,number];
  /** Round opening in a floating hoop. Bounds are its enclosing square and eyes lie on the hoop. */
  round?:boolean;
  /** A ring woven into the net round its middle, to aim at from high above: how far out it lies and how wide it is (metres). */
  ring?:{radius:number;width:number;color:number};
  /** A plain eight-sided knot where two ropes cross, instead of a wound collar. Three quarters of a net's triangles are collars,
   * and a course with seventy nets in sight of each other cannot pay for them. */
  plainKnots?:boolean;
}

const deform = /* glsl */`
  attribute float netMobility;
  uniform vec4 netImpact;
  uniform vec4 netBounds;
  uniform vec4 netLoad;
  uniform float netAge;
  uniform float netPreview;
  uniform float netFloor;
  float netOffset(vec2 p) {
    vec2 uv=(p-netBounds.xy)/netBounds.zw;
    float dome=max(0.,1.-uv.x*uv.x)*max(0.,1.-uv.y*uv.y);
    vec2 hit=(p-netImpact.xy)/netBounds.zw;
    float radius=length(hit);
    float local=exp(-dot(hit,hit)*2.8);
    float envelope=.18+.82*dome;
    // Both webs take about 90 ms to reach full compression.
    float t=netAge;
    float settle=1.-smoothstep(1.4,2.,t);
    float rebound=sin(t*15.)*exp(-t*2.8)*1.3;
    float wave=sin(radius*11.-t*17.)*exp(-pow((radius-t*1.4)/.32,2.))*exp(-t*2.5)*.15;
    vec2 edge=netBounds.zw-abs(p-netBounds.xy);
    float pinned=smoothstep(0.,min(1.5,min(netBounds.z,netBounds.w)*.4),min(edge.x,edge.y));
    vec2 load=(p-netLoad.xy)/netLoad.w;
    float weight=netLoad.z*exp(-dot(load,load))*pinned;
    // (a net with something under it goes down no further than that)
    return max(-netFloor,-weight-envelope*(netPreview+(netImpact.z*(rebound*(.30+.70*local)+wave)*settle)));
  }
`;
// (a toon bed is flat paint: it has no braid maps)
type SharedRopes={geometry:THREE.BufferGeometry;normal?:THREE.DataTexture;roughness?:THREE.DataTexture;refs:number};
/** A toon bed's two colours: the sheet, and the ring and spot laid on it. */
export interface ToonBedPaint { bed:THREE.ColorRepresentation; mark:THREE.ColorRepresentation }
const ropeResources=new Map<string,SharedRopes>();

/** Knotted, braided ropes and threaded lashings. Only their rendered positions bend. */
export class CarlisleMarineNet {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly eyes:THREE.Vector3[];
  readonly diagnostics={impacts:0,age:2,depth:0,hit:[0,0] as [number,number],anchors:8,
    weightDepth:0,weightAt:[0,0] as [number,number]};
  private readonly uniforms={
    netImpact:{value:new THREE.Vector4(0,0,0,0)},netBounds:{value:new THREE.Vector4()},
    netLoad:{value:new THREE.Vector4(0,0,0,1)},
    netAge:{value:2},netPreview:{value:0},netFloor:{value:1e3},
  };
  private readonly material:THREE.MeshStandardMaterial|THREE.MeshLambertMaterial;
  private readonly depth:THREE.MeshDepthMaterial;
  private readonly distance:THREE.MeshDistanceMaterial;
  private readonly shared:SharedRopes;
  private readonly resourceKey:string;
  private readonly framed:boolean;
  private readonly round:boolean;
  private readonly maxDepth:number;
  private readonly weightDepth:number;
  private pressed=false;
  constructor(readonly width:number,readonly length:number,readonly frameHeight=marineFrameHeight(width,length),style:'marine'|'tribal'|'toon'='marine',layout?:MarineNetLayout,paint?:ToonBedPaint) {
    this.group.name=style==='tribal'?'Old brown rope trampoline net':style==='toon'?'Toon trampoline bed':'Laced elastic marine net';this.group.userData.visualOnly=true;
    const w=width,d=length,h=frameHeight;
    const [x0,x1,z0,z1]=layout?.bounds??marineNetBounds(w,d);
    const cx=(x0+x1)/2,cz=(z0+z1)/2,hx=(x1-x0)/2,hz=(z1-z0)/2;
    this.uniforms.netBounds.value.set(cx,cz,hx,hz);
    const round=this.round=!!layout?.round;
    this.framed=layout?.key==='framed'||round;
    this.maxDepth=Math.min(2.25,Math.min(w,d)*.175);
    this.weightDepth=Math.min(.65,Math.min(w,d)*.085);
    this.uniforms.netLoad.value.w=THREE.MathUtils.clamp(Math.min(w,d)*.18,1.2,3.4);
    this.eyes=(layout?.eyes??MARINE_NET_EYES).map(([x,y,z])=>new THREE.Vector3(x*w,(y-.87)*h,z*d));
    this.resourceKey=[w,d,h,style,layout?.key??'',...(round?['round']:[]),...(layout?.ring?[layout.ring.radius,layout.ring.width,layout.ring.color]:[]),...(layout?.plainKnots?['plain']:[]),...(style==='toon'?[x0,x1,z0,z1,String(paint?.bed),String(paint?.mark)]:[])].join(':');
    let shared=ropeResources.get(this.resourceKey);
    if(!shared&&style==='toon'){
      const geometry=toonBed(x0,x1,z0,z1,paint??{bed:0x2b0037,mark:0xf4e9c2});
      geometry.computeBoundingBox();geometry.boundingBox!.min.y-=this.maxDepth*2;geometry.boundingBox!.max.y+=this.maxDepth;geometry.computeBoundingSphere();
      geometry.userData.shared=true;
      shared={geometry,refs:0};ropeResources.set(this.resourceKey,shared);
    }
    if(!shared){
      const radius=Math.min(w,d)*(round ? .007 : .0038),sag=Math.min(.15,Math.min(w,d)*.012);
      const pieces:THREE.BufferGeometry[]=[];
      const profile=(x:number,z:number)=>round?Math.max(0,1-((x-cx)/hx)**2-((z-cz)/hz)**2):Math.max(0,1-((x-cx)/hx)**2)*Math.max(0,1-((z-cz)/hz)**2);
      const position=(x:number,z:number,y=0)=>new THREE.Vector3(x,y-sag*profile(x,z),z);
      const tube=(curve:THREE.Curve<THREE.Vector3>,r:number,color:number,mobility:(t:number)=>number=()=>1,segments?:number)=>{
        const arc=curve.getLength(),count=segments??Math.max(8,Math.ceil(arc/(Math.min(w,d)*.025)));
        const geometry=new THREE.TubeGeometry(curve,count,r,6,false),n=geometry.attributes.position.count;
        const brown:Record<number,number>={0xcb551f:0x785136,0xe77630:0x987348,0xe98039:0x9c794f,0xb3481d:0x65452f,0xf49a54:0xb08b5a};
        const colors=new Float32Array(n*3),flex=new Float32Array(n),c=new THREE.Color(style==='tribal'?(brown[color]??color):color),uv=geometry.attributes.uv;
        for(let i=0;i<n;i++){
          const t=uv.getX(i),shade=.94+.06*Math.sin(t*arc*19);
          colors.set([c.r*shade,c.g*shade,c.b*shade],i*3);flex[i]=mobility(curve.getUtoTmapping(t,0));
          uv.setX(i,t*arc/(r*12));
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.setAttribute('netMobility',new THREE.BufferAttribute(flex,1));pieces.push(geometry);
      };
      const curve=(points:THREE.Vector3[],closed=false)=>new THREE.CatmullRomCurve3(points,closed,'centripetal',.5);
      const spacing=Math.min(w,d)*(round ? .065 : .039),step=spacing*Math.SQRT2;
      // Diagonals z = ±x + b. Clip them at the hoop and keep a knot at the centre.
      const limit=round?hx*Math.SQRT2:hx+hz,origin=round?-Math.floor(limit/step)*step:-limit+step*.5;
      for(const slope of [-1,1])for(let b=origin;b<limit;b+=step){
        const chord=round ? Math.sqrt(Math.max(0,2*hx*hx-b*b)) : 0;
        const candidates=round?[-1,1].map(sign=>{const x=(-slope*b+sign*chord)/2;return [x,slope*x+b];}):[[-hx,-slope*hx+b],[hx,slope*hx+b],[(-hz-b)/slope,-hz],[(hz-b)/slope,hz]];
        const points=candidates.filter(([x,z])=>Math.abs(x)<=hx+1e-5&&Math.abs(z)<=hz+1e-5)
          .filter((p,i,a)=>a.findIndex(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6)===i);
        if(points.length!==2)continue;
        const [a,bp]=points,delta=new THREE.Vector2(bp[0]-a[0],bp[1]-a[1]),steps=Math.max(4,Math.ceil(delta.length()/spacing)*2);
        const path=Array.from({length:steps+1},(_,i)=>{
          const t=i/steps,x=a[0]+delta.x*t+cx,z=a[1]+delta.y*t+cz;
          // Interlaced strands pass over/under each other instead of intersecting.
          const crossing=((z-cz)+slope*(x-cx)-origin)/step+Math.round((b-origin)/step);
          return position(x,z,Math.cos(crossing*Math.PI)*radius*.8*slope);
        });
        tube(curve(path),radius,round?(slope===1?0xdbb679:0xffe2a4):(slope===1?0xcb551f:0xe77630));
      }
      // The target: turns of pale rope laid side by side on the net. They hang on the same knots, so they dip and ring with it.
      if(layout?.ring){
        const {radius:out,width,color}=layout.ring,r=radius*1.5,turns=Math.max(1,Math.round(width/(r*2.1)));
        for(let i=0;i<turns;i++){
          const at=out-width/2+(i+.5)*width/turns;
          tube(curve(Array.from({length:40},(_,j)=>{const a=j*Math.PI/20;return position(cx+Math.cos(a)*at,cz+Math.sin(a)*at,radius*2.4);}),true),r,color,()=>1,72);
        }
      }
      // Bound perimeter.
      const corners=round?[]:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
      if(round)tube(curve(Array.from({length:48},(_,i)=>{const a=i*Math.PI/24;return position(cx+hx*Math.cos(a),cz+hz*Math.sin(a));}),true),radius*1.9,0xbe8f52);
      for(let i=0;i<corners.length;i++){
        const a=corners[i],b=corners[(i+1)%4];
        tube(curve(Array.from({length:13},(_,j)=>position(a[0]+(b[0]-a[0])*j/12,a[1]+(b[1]-a[1])*j/12))),radius*1.9,0xe98039);
      }
      // Actual knot collars at every diamond intersection, including the perimeter ties.
      const knot=(p:THREE.Vector3,tangent:THREE.Vector3,r=radius)=>{
        const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize(),points=[];
        for(let i=0;i<=12;i++){
          const a=i/12*Math.PI*4;
          points.push(p.clone().addScaledVector(side,Math.cos(a)*r*1.1).add(new THREE.Vector3(0,Math.sin(a)*r*1.1,0)).addScaledVector(tangent,(i/12-.5)*r*3));
        }
        tube(curve(points),r*.53,round?0x9a6334:0xb3481d,()=>1,14);
      };
      const bead=(p:THREE.Vector3)=>{
        const wide=radius*2.5,high=radius*2.3,c=new THREE.Color(round?0x875b3b:0xb3481d),geometry=new THREE.BufferGeometry(),at:number[]=[],normal:number[]=[],tint:number[]=[];
        for(const [x,y,z] of [[1,0,1],[-1,0,1],[-1,0,-1],[1,0,-1],[0,1,0],[0,-1,0]]){at.push(p.x+x*wide*.707,p.y+y*high,p.z+z*wide*.707);const l=Math.hypot(x,y,z);normal.push(x/l,y/l,z/l);tint.push(c.r,c.g,c.b);}
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(at,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
        geometry.setAttribute('netMobility',new THREE.Float32BufferAttribute(new Float32Array(6).fill(1),1));
        geometry.setIndex([0,4,1,1,4,2,2,4,3,3,4,0,1,5,0,2,5,1,3,5,2,0,5,3]);pieces.push(geometry);
      };
      for(let a=origin;a<limit;a+=step)for(let b=origin;b<limit;b+=step){
        const x=(b-a)/2,z=(a+b)/2;
        const inside=round ? Math.hypot(x,z)<hx-radius*3 : Math.abs(x)<hx-radius*3&&Math.abs(z)<hz-radius*3;
        if(!inside)continue;
        const point=position(x+cx,z+cz);
        if(layout?.plainKnots)bead(point);else knot(point,new THREE.Vector3(1,0,1).normalize());
      }
      this.eyes.forEach((eye,index)=>{
        const side=index<4,sign=index<2?-1:index<4?1:index<6?-1:1;
        const normal=round?eye.clone().setY(0).normalize():side?new THREE.Vector3(sign,0,0):new THREE.Vector3(0,0,sign);
        const tangent=round?new THREE.Vector3(-normal.z,0,normal.x):side?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
        const tied=round?position(cx+hx*normal.x,cz+hz*normal.z):side?position(sign<0?x0:x1,eye.z):position(eye.x,sign<0?z0:z1);
        // Two turns go through the measured hole and around its crown. The pinned
        // part has zero mobility; deformation tapers only along the hanging legs.
        for(const turn of [-1,1]){
          const spread=radius*2.5,near=tied.clone().addScaledVector(tangent,turn*spread*1.6);
          const hole=eye.clone().addScaledVector(tangent,turn*radius*.3);
          const outer=hole.clone().addScaledVector(normal,radius*2.7);
          const over=eye.clone().add(new THREE.Vector3(0,h*.145+radius,0));
          const inner=over.clone().addScaledVector(normal,-radius*3.2);
          const path=curve([near,near.clone().lerp(hole,.6),hole,outer,over,inner,near.clone().addScaledVector(tangent,turn*radius*2)]);
          tube(path,radius*.74,round?0xf5d29b:0xf49a54,t=>t<1/3?1-t*3:t>5/6?(t-5/6)*6:0,32);
        }
        knot(tied,tangent,radius*1.9);
      });
      // Corner guys wrap the existing corner blocks rather than stopping in midair.
      corners.forEach(([x,z])=>{
        const p=position(x,z),outer=layout
          ?new THREE.Vector3(x<cx?-layout.corners[0]:layout.corners[0],-h*.17,z<cz?-layout.corners[1]:layout.corners[1])
          :new THREE.Vector3(x<cx?-w*.44:w*.46,-h*.17,z<cz?-d*.46:d*.46);
        tube(curve([p,p.clone().lerp(outer,.5),outer,new THREE.Vector3(outer.x,-h*.38,outer.z),p.clone().add(new THREE.Vector3(radius*3,0,0))]),radius,0xe98039,t=>Math.abs(t-.5)*2,24);
      });
      const geometry=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());
      if(round){
        // Pin the rope ends and their bindings firmly to the hoop.
        const {position,netMobility}=geometry.attributes;
        for(let i=0;i<position.count;i++){
          const r=Math.hypot(position.getX(i)-cx,position.getZ(i)-cz);
          netMobility.setX(i,netMobility.getX(i)*THREE.MathUtils.smoothstep(hx-r,0,.4));
        }
      }
      geometry.computeBoundingBox();geometry.boundingBox!.min.y-=this.maxDepth*2;geometry.boundingBox!.max.y+=this.maxDepth;geometry.computeBoundingSphere();
      geometry.userData.shared=true;
      const maps=braidedMaps();maps.normal.userData.shared=maps.roughness.userData.shared=true;
      shared={geometry,...maps,refs:0};
      ropeResources.set(this.resourceKey,shared);
    }
    this.shared=shared;shared.refs++;
    // (a toon bed is lit as the park's own paint is: the Shopify toon light takes any lit material)
    this.material=style==='toon'?new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true})
      :new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,normalMap:shared.normal,normalScale:new THREE.Vector2(.6,.6),roughnessMap:shared.roughness});
    this.depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});this.distance=new THREE.MeshDistanceMaterial();
    for(const material of [this.material,this.depth,this.distance]){
      material.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,this.uniforms);shader.vertexShader=deform+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\ntransformed.y+=netOffset(position.xz)*netMobility;`);
        if(material===this.material)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          float e=.005;
          float dx=(netOffset(position.xz+vec2(e,0.))-netOffset(position.xz-vec2(e,0.)))/(2.*e)*netMobility;
          float dz=(netOffset(position.xz+vec2(0.,e))-netOffset(position.xz-vec2(0.,e)))/(2.*e)*netMobility;
          objectNormal=normalize(vec3(objectNormal.x-dx*objectNormal.y,objectNormal.y,objectNormal.z-dz*objectNormal.y));
        `);
      };
      material.customProgramCacheKey=()=>`marine-rope-v6-${material.type}`;
    }
    this.mesh=new THREE.Mesh(shared.geometry,this.material);this.mesh.name='Woven ropes, knots and eight threaded lashings';
    this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.customDepthMaterial=this.depth;this.mesh.customDistanceMaterial=this.distance;
    this.group.add(this.mesh);
  }
  private impactDepth(speed:number):number {
    // On small pads a full stroke has to read in a wide side view.
    return this.maxDepth*(this.framed ? THREE.MathUtils.clamp(speed/30,.88,1) : THREE.MathUtils.clamp(speed/52,.5,1.25));
  }
  launchDip(x:number,z:number,speed:number,slam=false):number {
    if(!this.framed&&!slam)return 0;
    const b=this.uniforms.netBounds.value;
    const u=(x-b.x)/b.z,v=(z-b.y)/b.w;
    const dome=Math.max(0,1-u*u)*Math.max(0,1-v*v);
    // Same envelope as the shader, fading to zero on rigid timber.
    const stroke=this.impactDepth(speed)*(.18+.82*dome);
    const flex=this.round?THREE.MathUtils.smoothstep(b.z-Math.hypot(x-b.x,z-b.y),0,.4):THREE.MathUtils.smoothstep(dome,0,.2);
    return Math.min(this.floor,slam ? .9*stroke : Math.min(.7,stroke))*flex;
  }
  impact(x:number,z:number,speed:number) {
    const depth=this.impactDepth(speed);
    const b=this.uniforms.netBounds.value;
    // A native rim contact transmits its load to the adjacent bound edge.
    this.uniforms.netImpact.value.set(THREE.MathUtils.clamp(x,b.x-b.z*.94,b.x+b.z*.94),THREE.MathUtils.clamp(z,b.y-b.w*.94,b.y+b.w*.94),depth,0);this.uniforms.netAge.value=0;
    this.diagnostics.impacts++;this.diagnostics.hit=[x,z];this.diagnostics.depth=depth;this.diagnostics.age=0;
  }
  /** A one-step lease: supported walkers renew it after each simulation step.
   * Releasing, jumping, respawning or leaving this net cannot leave a dent stuck. */
  press(x:number,z:number) {
    const b=this.uniforms.netBounds.value;
    if(Math.abs(x-b.x)>=b.z||Math.abs(z-b.y)>=b.w)return;
    const load=this.uniforms.netLoad.value;
    load.x=x;load.y=z;this.pressed=true;
    this.diagnostics.weightAt[0]=x;this.diagnostics.weightAt[1]=z;
  }
  /** Same local weight field as the vertex/depth/distance shaders. Only the
   * rendered rider follows it, so walking cannot change collision or jump arcs. */
  weightOffset(x:number,z:number) {
    const b=this.uniforms.netBounds.value,load=this.uniforms.netLoad.value;
    const edge=Math.min(b.z-Math.abs(x-b.x),b.w-Math.abs(z-b.y));
    const pinned=THREE.MathUtils.smoothstep(edge,0,Math.min(1.5,Math.min(b.z,b.w)*.4));
    return Math.max(-this.uniforms.netFloor.value,-load.z*Math.exp(-((x-load.x)**2+(z-load.y)**2)/load.w**2)*pinned);
  }
  /** Something lies this far under the net (metres): the ropes, and a rider seated on them, go down no further. */
  setFloor(depth:number) {this.uniforms.netFloor.value=Math.max(0,depth);}
  get floor(){return this.uniforms.netFloor.value;}
  /** The rope opening, deck-local: [x0, x1, z0, z1]. */
  get bounds():[number,number,number,number]{const b=this.uniforms.netBounds.value;return [b.x-b.z,b.x+b.z,b.y-b.w,b.y+b.w];}
  update(dt:number) {
    this.uniforms.netAge.value=Math.min(2,this.uniforms.netAge.value+dt);this.diagnostics.age=this.uniforms.netAge.value;
    const load=this.uniforms.netLoad.value,target=this.pressed?this.weightDepth:0;
    load.z+=(target-load.z)*(1-Math.exp(-(this.pressed?14:8)*Math.max(0,dt)));
    if(!this.pressed&&load.z<.001)load.z=0;
    this.pressed=false;this.diagnostics.weightDepth=load.z;
  }
  get compression(){return this.uniforms.netPreview.value/this.maxDepth;}
  setCompression(value:number) {this.uniforms.netPreview.value=THREE.MathUtils.clamp(value,0,1)*this.maxDepth;}
  /** Portable workshop export: retain the same ropes and bake a compression morph.
   * Gameplay uses the live impact shader, which cannot be serialized in glTF. */
  bakeForExport() {
    const group=new THREE.Group();group.copy(this.group,false);
    const geometry=this.mesh.geometry.clone();geometry.userData.shared=false;
    const position=geometry.attributes.position,compressed=position.clone(),mobility=geometry.attributes.netMobility,b=this.uniforms.netBounds.value;
    for(let i=0;i<position.count;i++){
      const x=(position.getX(i)-b.x)/b.z,z=(position.getZ(i)-b.y)/b.w;
      const dome=Math.max(0,1-x*x)*Math.max(0,1-z*z);
      compressed.setY(i,position.getY(i)-(.18+.82*dome)*this.maxDepth*mobility.getX(i));
    }
    const deformed=geometry.clone();deformed.setAttribute('position',compressed);deformed.computeVertexNormals();
    geometry.morphAttributes.position=[compressed];geometry.morphAttributes.normal=[deformed.attributes.normal.clone()];deformed.dispose();
    const material=this.material.clone() as THREE.MeshStandardMaterial,maps:THREE.Texture[]=[];
    // GLTFExporter merges metallic/roughness through a canvas and cannot draw a
    // DataTexture image directly. Make temporary export-only bitmap sources.
    for(const key of ['normalMap','roughnessMap'] as const){
      const source=material[key] as THREE.DataTexture|null|undefined;
      if(!source)continue;
      const bitmap=document.createElement('canvas');
      bitmap.width=source.image.width;bitmap.height=source.image.height;
      const context=bitmap.getContext('2d')!,pixels=context.createImageData(bitmap.width,bitmap.height);
      pixels.data.set(source.image.data as Uint8Array);context.putImageData(pixels,0,0);
      const texture=new THREE.CanvasTexture(bitmap);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.flipY=false;
      material[key]=texture;maps.push(texture);
    }
    const mesh=new THREE.Mesh(geometry,material);mesh.name=this.mesh.name;
    mesh.morphTargetDictionary={compression:0};group.add(mesh);
    return{group,dispose:()=>{geometry.dispose();material.dispose();maps.forEach(t=>t.dispose());}};
  }
  dispose(){
    if(--this.shared.refs===0){this.shared.geometry.dispose();this.shared.normal?.dispose();this.shared.roughness?.dispose();ropeResources.delete(this.resourceKey);}
    this.material.dispose();this.depth.dispose();this.distance.dispose();this.group.removeFromParent();
  }
}

/** A toon trampoline's bed: one flat sheet over the opening in the bed's colour, and a ring and a spot in the mark's
 * colour laid 2 cm over it, every part fine enough to bend with the sheet. All of it is free to move: the shader pins
 * the edges and the frame hides where they meet it. */
function toonBed(x0:number,x1:number,z0:number,z1:number,paint:ToonBedPaint):THREE.BufferGeometry {
  const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2,r=Math.min(w,d)/2,STEP=.25;
  const sheet=new THREE.PlaneGeometry(w,d,Math.max(8,Math.ceil(w/STEP)),Math.max(8,Math.ceil(d/STEP)));
  // (rings with radial steps, the spot too, so that their faces follow the sheet's bend and do not cut through it)
  const ring=new THREE.RingGeometry(r*.46,r*.6,72,3),spot=new THREE.RingGeometry(r*.005,r*.15,40,3);
  const paintIt=(geometry:THREE.BufferGeometry,color:THREE.ColorRepresentation,lift:number)=>{
    geometry.rotateX(-Math.PI/2);geometry.translate(cx,lift,cz);
    const n=geometry.attributes.position.count,c=new THREE.Color(color),colors=new Float32Array(n*3);
    for(let i=0;i<n;i++)colors.set([c.r,c.g,c.b],i*3);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geometry.setAttribute('netMobility',new THREE.BufferAttribute(new Float32Array(n).fill(1),1));
    return geometry;
  };
  const pieces=[paintIt(sheet,paint.bed,0),paintIt(ring,paint.mark,.02),paintIt(spot,paint.mark,.02)];
  const geometry=mergeGeometries(pieces);pieces.forEach(piece=>piece.dispose());
  return geometry;
}

function braidedMaps() {
  const size=128,n=new Uint8Array(size*size*4),r=new Uint8Array(size*size*4);
  const height=(x:number,y:number)=>Math.sin((x/size*2-y/size*3)*Math.PI*2)*.65+Math.sin((x/size*14+y/size*9)*Math.PI*2)*.13;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const at=(y*size+x)*4,dx=(height(x+1,y)-height(x-1,y))*1.6,dy=(height(x,y+1)-height(x,y-1))*1.6;
    const normal=new THREE.Vector3(-dx,-dy,1).normalize();n.set([(normal.x*.5+.5)*255,(normal.y*.5+.5)*255,(normal.z*.5+.5)*255,255],at);
    const value=220+height(x,y)*24;r.set([value,value,value,255],at);
  }
  const texture=(data:Uint8Array<ArrayBuffer>)=>{const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;};
  return{normal:texture(n),roughness:texture(r)};
}
