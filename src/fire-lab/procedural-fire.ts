import * as THREE from 'three';
import {attachFlameHeat} from '../flameHeatSource';
import {writeTorchHeat} from '../torchHeat';
import type {FireArrangement} from './exhibits';
import {flameVertex,flameFragment,INTERVALS,sparkVertex,sparkFragment} from './flame-shader';

interface Burner {
  // Half widths of the volume and length along the flow, before level scaling.
  size:[number,number,number];
  foot:number;
  rate:number;
  rolls:[number,number];
  spectrum:[number,number,number];
  // Wider sources feed two existing heat streams on opposite sides.
  heatOffset?:number;
  sparks?:number;
}

const gold:[number,number,number]=[0xfa2207,0xff8508,0xfff8a4];
const burners:Record<FireArrangement,Burner>={
  torch:{size:[1.15,3.95,1.15],foot:-.27,rate:1.22,rolls:[.82,.82],spectrum:gold,sparks:8},
  bonfire:{size:[2.28,4.68,2.28],foot:-.25,rate:.89,rolls:[1.65,1.65],spectrum:gold,sparks:35},
  wall:{size:[2.48,2.48,.78],foot:-.25,rate:1.03,rolls:[3.45,.72],spectrum:[0xff5303,0xffb411,0xffffa4],heatOffset:1.26,sparks:24},
  ring:{size:[.47,1.81,.47],foot:-.09,rate:1.32,rolls:[.82,.82],spectrum:[0x33b908,0x8fff1e,0xffffb5],heatOffset:1.5},
  jet:{size:[1.04,4.45,1.04],foot:0,rate:1.94,rolls:[.81,.81],spectrum:[0x105aff,0x11dfff,0xcfeeff],heatOffset:.08},
  wisp:{size:[1.17,4.36,1.17],foot:-.29,rate:.74,rolls:[.8,.8],spectrum:[0x008dc9,0x0fffb9,0xb7ffff]},
  vortex:{size:[1.57,3.95,1.57],foot:-.31,rate:1.05,rolls:[1.2,1.2],spectrum:[0x6910ff,0xcd32ff,0xffc1fa],heatOffset:.5},
  embers:{size:[1.61,2.14,1.17],foot:-.22,rate:1.07,rolls:[1.93,1.58],spectrum:[0xad0bc7,0xff1681,0xffcfde],heatOffset:.5,sparks:24},
};
const nozzleX=-1.9,nozzleY=1.05;
const screenBlend:THREE.ShaderMaterialParameters={
  transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,
  blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,
  depthTest:true,depthWrite:false,toneMapped:false,
};

/** A volume for each fuel source. Repeated instances in a single draw cover
 * successive sections of the view ray and, for the ring, all ten sockets. */
export class ProceduralFire extends THREE.Group {
  readonly mesh:THREE.InstancedMesh<THREE.BoxGeometry,THREE.ShaderMaterial>;
  private readonly sparks?:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  readonly uniforms;

  constructor(readonly arrangement:FireArrangement,seed:number){
    super();
    this.name='Procedural fire · '+arrangement;
    const burner=burners[arrangement],[fringe,body,core]=burner.spectrum;
    const jet=arrangement==='jet',ring=arrangement==='ring';
    const scale=new THREE.Vector3(...burner.size);
    this.uniforms={
      time:{value:0},phase:{value:seed*1.27},speed:{value:burner.rate},pressure:{value:1},
      extent:{value:scale},eddies:{value:new THREE.Vector2(...burner.rolls)},
      fringe:{value:new THREE.Color(fringe)},body:{value:new THREE.Color(body)},core:{value:new THREE.Color(core)},
      strip:{value:Number(arrangement==='wall')},spiral:{value:Number(arrangement==='vortex')},
      jet:{value:Number(jet)},bed:{value:Number(arrangement==='bonfire'||arrangement==='embers')},
    };
    const material=new THREE.ShaderMaterial({
      ...screenBlend,name:this.name,uniforms:this.uniforms,vertexShader:flameVertex,fragmentShader:flameFragment,
      side:THREE.BackSide,
    });
    const count=ring?10:1;
    this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(2,1,2).translate(0,.5,0),material,count*INTERVALS);
    const matrix=new THREE.Matrix4();
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count;
      matrix.makeRotationZ(jet?-Math.PI/2:0).scale(scale);
      if(jet)matrix.setPosition(nozzleX,nozzleY,0);
      else if(ring)matrix.setPosition(Math.cos(angle)*1.5,burner.foot,Math.sin(angle)*1.5);
      else matrix.setPosition(0,burner.foot,0);
      for(let j=0;j<INTERVALS;j++)this.mesh.setMatrixAt(i*INTERVALS+j,matrix);
    }
    this.add(this.mesh);

    if(burner.sparks){
      const geometry=new THREE.InstancedBufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
      geometry.setIndex([0,1,2,0,2,3]);
      geometry.instanceCount=burner.sparks;
      geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.7*scale.y,0),scale.length());
      this.sparks=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
        ...screenBlend,name:'Rising embers',uniforms:this.uniforms,vertexShader:sparkVertex,fragmentShader:sparkFragment,
      }));
      this.add(this.sparks);
    }

    // Both draws belong after the frozen-world refraction pass. Only the
    // burning gas contributes heat, in the same local axes as the volume.
    const size=Math.min(2.3,scale.y*.52),offset=burner.heatOffset??0;
    attachFlameHeat(this,emit=>{
      for(let i=0;i<(offset?2:1);i++){
        const side=i?offset:-offset;
        writeTorchHeat((x,y,z,w,h,heat,phase)=>{
          if(jet)emit(nozzleX+y,nozzleY-x+.43*scale.x*(y/scale.y)**2,z+side,w,h,heat,phase);
          else emit(x+side,y,z,w,h,heat,phase);
        },this.uniforms.time.value,-.25*size,size,1,i+seed*7);
      }
    },this.children);
  }

  update(time:number){
    this.uniforms.time.value=time;
    // Drive the flame and its cast light from the same gentle fluctuations.
    const t=time*this.uniforms.speed.value+this.uniforms.phase.value;
    this.uniforms.pressure.value=1+.053*Math.sin(t*5.4)+.034*Math.sin(t*9.1)+.022*Math.sin(t*15.7);
  }

  get lightScale(){return this.uniforms.pressure.value;}

  dispose(){
    this.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.sparks?.geometry.dispose();
    this.sparks?.material.dispose();
  }
}
