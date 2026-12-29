import * as THREE from 'three';
import {attachFlameHeat} from '../flameHeatSource';
import {writeTorchHeat} from '../torchHeat';
import {EXHIBITS,type FireArrangement} from './exhibits';
import {flameVertex,flameFragment,sparkVertex,sparkFragment,updatePhases,updateFolds} from './flame-shader';
import {Plume} from './plume';

interface Burner {
  height:number;
  rate:number;
  aspect:number;
  spectrum:[fringe:number,body:number,core:number];
  grade?:[temperature:number,brightness:number];
  heatOffset?:number;
  sparks?:number;
}

interface Volume {
  mesh:THREE.InstancedMesh<THREE.BoxGeometry,THREE.ShaderMaterial>;
  plume:Plume;
  offset:number;
  phases:Float32Array;
  folds:Float32Array;
}

// Fringe, body and core of the first procedural study, in sRGB. Three
// converts the stops to linear light before the shader interpolates them.
const gold:Burner['spectrum']=[0xfa2207,0xff8508,0xfff8a4];
export const burners:Record<FireArrangement,Burner>={
  torch:{height:3.7,rate:1,aspect:1,spectrum:gold},
  bonfire:{height:4.5,rate:.765,aspect:1,spectrum:gold,sparks:6},
  wall:{height:2.15,rate:.998,aspect:1.118,spectrum:[0xff5303,0xffb411,0xffffa4],grade:[1.15,1],heatOffset:1.26,sparks:8},
  ring:{height:2.04,rate:1.04,aspect:.88,spectrum:[0x33b908,0x8fff1e,0xffffb5],grade:[.97,.98],heatOffset:1.5},
  jet:{height:4.43,rate:1.22,aspect:.865,spectrum:[0x105aff,0x11dfff,0xcfeeff],grade:[.94,.7],heatOffset:.08},
  wisp:{height:3.93,rate:.76,aspect:.85,spectrum:[0x008dc9,0x0fffb9,0xb7ffff],grade:[1.05,1]},
  vortex:{height:3.72,rate:1.08,aspect:.61,spectrum:[0x6910ff,0xcd32ff,0xffc1fa],grade:[.87,.91],heatOffset:.5},
  embers:{height:1.58,rate:.845,aspect:1.12,spectrum:[0xad0bc7,0xff1681,0xffcfde],grade:[.95,1],heatOffset:.5,sparks:15},
};

const nozzleX=-1.9,nozzleY=1.05;
export const screenBlend:THREE.ShaderMaterialParameters={
  transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,
  blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,
  depthTest:true,depthWrite:false,toneMapped:false,
};

export class ProceduralFire extends THREE.Group {
  private readonly volumes:Volume[]=[];
  private readonly sparks?:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  private luminosity=1;
  readonly coals?:Float32Array;
  readonly uniforms;

  constructor(readonly arrangement:FireArrangement,seed:number){
    super();
    this.name='Procedural fire · '+arrangement;
    const burner=burners[arrangement],jet=arrangement==='jet',ring=arrangement==='ring';
    const bed=arrangement==='bonfire',wall=arrangement==='wall',spiral=arrangement==='vortex',hearth=arrangement==='embers';
    const inks=burner.spectrum.map(rgb=>new THREE.Color(rgb));
    const [temperature,brightness]=burner.grade??[1,1];
    this.uniforms={
      time:{value:0},phase:{value:seed*1.27},speed:{value:burner.rate},
      inks:{value:inks},grade:{value:new THREE.Vector2(temperature,brightness)},
    };
    const count=ring ? 10 : wall ? 7 : spiral||hearth ? 5 : 1;
    const defines=bed ? {BASIN:1} : wall||hearth ? {BROAD:1} : jet ? {JET:1} : {};
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count;
      const plume=new Plume(seed*13+i,arrangement);
      const offset=this.uniforms.phase.value+i*2.421;
      const phases=new Float32Array(bed ? 24 : 12);
      const folds=new Float32Array(5*3);
      const material=new THREE.ShaderMaterial({
        ...screenBlend,name:this.name,defines,side:THREE.BackSide,
        vertexShader:flameVertex,fragmentShader:flameFragment,
        uniforms:{
          ...this.uniforms,phases:{value:phases},folds:{value:folds},packets:{value:plume.packed},
          bounds:{value:plume.bounds},lower:{value:plume.lower},upper:{value:plume.upper},
        },
      });
      // A conservative frustum bound. The vertex shader fits both layers
      // to the active gas each frame using the eight signs of the corners.
      const width=spiral||jet ? 1.5 : 1.1;
      const box=new THREE.BoxGeometry(width,1.6,width).translate(0,.45,0);
      const mesh=new THREE.InstancedMesh(box,material,2);
      const variation=count>1 ? (spiral ? .18 : .073)*Math.sin(i*23.1+seed) : 0;
      const length=burner.height*(1+variation);
      const span=burner.aspect*(spiral ? burner.height : length);
      mesh.scale.set(span,length,span);
      if(jet){
        mesh.rotation.z=-Math.PI/2;
        mesh.position.set(nozzleX,nozzleY,0);
      }else if(ring){
        mesh.position.set(Math.cos(angle)*1.5,0,Math.sin(angle)*1.5);
      }else if(wall||hearth){
        mesh.position.set((i-(count-1)/2)*(wall ? .485 : .37),wall ? -.157 : -.028,(i%2)*.08);
      }else if(spiral){
        mesh.rotation.y=angle;
        mesh.position.y=-.13;
      }else mesh.position.y=bed ? -.274 : -.07;
      this.add(mesh);
      this.volumes.push({mesh,plume,offset,phases,folds});
    }
    if(bed)this.coals=this.volumes[0].plume.contact;
    else if(wall||hearth||spiral)this.coals=new Float32Array(count*4);
    this.update(0);

    if(burner.sparks){
      // Keep the original spark colours separate from the gas spectrum.
      const {hue}=EXHIBITS.find(spec=>spec.arrangement===arrangement)!;
      const body=new THREE.Color(0xfca727).offsetHSL(hue,0,0);
      const core=new THREE.Color(0xfdf9ae).offsetHSL(hue,0,0);
      const scale=bed ? new THREE.Vector3(2.2,4.68,2.2)
        : wall ? new THREE.Vector3(2.48,2.48,.78) : new THREE.Vector3(1.38,2.14,1.14);
      const geometry=new THREE.InstancedBufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
      geometry.setIndex([0,1,2,0,2,3]);
      geometry.instanceCount=burner.sparks;
      geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.7*scale.y,0),scale.length());
      this.sparks=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
        ...screenBlend,name:'Rising embers',vertexShader:sparkVertex,fragmentShader:sparkFragment,
        uniforms:{...this.uniforms,extent:{value:scale},body:{value:body},core:{value:core},strip:{value:Number(wall)}},
      }));
      this.add(this.sparks);
    }

    // All emitters belong after the frozen-world refraction pass. Only the
    // burning gas contributes heat, in the same local axes as the volume.
    const size=Math.min(2.3,burner.height*.55),offset=burner.heatOffset??0;
    attachFlameHeat(this,emit=>{
      for(let i=0;i<(offset?2:1);i++){
        const side=i?offset:-offset;
        writeTorchHeat((x,y,z,w,h,heat,phase)=>{
          if(jet)emit(nozzleX+y,nozzleY-x+.41*(y/burner.height)**2,z+side,w,h,heat,phase);
          else emit(x+side,y,z,w,h,heat,phase);
        },this.uniforms.time.value,-.25*size,size,1,i+seed*7);
      }
    },this.children);
  }

  update(time:number){
    if(!Number.isFinite(time))return;
    const u=this.uniforms;
    u.time.value=time;
    const clock=time*u.speed.value;
    let light=0;
    if(this.arrangement==='vortex')this.rotation.y=-.8*time;
    for(let i=0;i<this.volumes.length;i++){
      const {plume,phases,folds,offset,mesh}=this.volumes[i];
      plume.update(clock);
      updatePhases(phases,clock+offset,this.arrangement==='bonfire');
      updateFolds(folds,clock+offset);
      light+=plume.light;
      // The clinker stays put as the flames move. Transform the heat
      // centroid into the coal bed's coordinates, in burner lengths.
      const foot=plume.footprint;
      if(foot&&this.coals){
        const angle=this.rotation.y+mesh.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
        const length=burners[this.arrangement].height;
        const x=foot.x*mesh.scale.x,z=foot.z*mesh.scale.z;
        this.coals[i*4]=(mesh.position.x+c*x+s*z)/length;
        this.coals[i*4+1]=(mesh.position.z-s*x+c*z)/length;
        this.coals[i*4+2]=this.arrangement==='vortex' ? 84 : 48;
        this.coals[i*4+3]=foot.power*14;
      }
    }
    this.luminosity=light/this.volumes.length;
  }

  get lengthScale(){return burners[this.arrangement].height*this.scale.y;}
  get lightScale(){return this.luminosity;}

  dispose(){
    this.removeFromParent();
    for(const {mesh} of this.volumes){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}
    this.sparks?.geometry.dispose();
    this.sparks?.material.dispose();
  }
}
