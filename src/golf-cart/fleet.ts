import * as THREE from 'three';
import { GolfCartKit, CART_PALETTES, CART_DIMENSIONS, type GolfCartModel } from './model';
import { GolfDriverKit, DRIVER_STYLES, type DriverStyle } from './driver';
import { GolfCartPhysics, CartAutopilot, CART_PHYSICS, type CartGround, type CartSpawn, type CartObstacle, type CartRoute, type CartInput, type CartPhysicsOptions } from './physics';

export interface FleetOptions {ground:CartGround;spawns:readonly CartSpawn[];routes?:readonly CartRoute[];obstacles?:readonly CartObstacle[];physics?:CartPhysicsOptions}
interface Chip {x:number;y:number;z:number;vx:number;vy:number;vz:number;life:number;spin:number}
/** Fleet owns meshes/materials/drivers; kit buffers are disposed exactly once on unload. */
export class GolfCartFleet {
  readonly root=new THREE.Group();readonly kit=new GolfCartKit();readonly drivers=new GolfDriverKit();readonly models:GolfCartModel[];
  readonly physics:GolfCartPhysics;readonly pilots:CartAutopilot[];readonly driverStyles:DriverStyle[];
  selected=-1;input:CartInput={throttle:0,steer:0,brake:0,handbrake:false};
  private chips:Chip[]=Array.from({length:48},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,spin:0}));
  private chipMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.08,.035,.13),new THREE.MeshStandardMaterial({color:'#ffe2a4',roughness:.9}),48);
  private nextChip=0;private dummy=new THREE.Object3D();private disposed=false;
  private batches:{mesh:THREE.InstancedMesh;sources:THREE.Mesh[]}[]=[];
  private inverseRoot=new THREE.Matrix4();private instanceMatrix=new THREE.Matrix4();
  constructor(options:FleetOptions){
    this.root.name='GolfCartFleet';this.physics=new GolfCartPhysics(options.ground,options.spawns,options.obstacles,options.physics);
    this.pilots=(options.routes??[]).map(r=>new CartAutopilot(r));this.driverStyles=options.spawns.map((_,i)=>DRIVER_STYLES[i%3]);
    this.models=options.spawns.map((_,i)=>{const model=this.kit.create(CART_PALETTES[i%CART_PALETTES.length]);model.setDriver(this.drivers.create(this.driverStyles[i]));model.root.name=`GolfCart-${i+1}`;model.root.scale.setScalar(this.physics.scale);this.root.add(model.root);return model;});
    // Batch identical component geometry across the fleet, including all wheels.
    // Originals keep their hierarchy for driver sockets/export, on a non-rendered layer.
    const kitGeometry=new Set([...this.kit.parts.map(p=>p.geometry),this.kit.wheel,this.kit.steering]);
    const groups=new Map<THREE.BufferGeometry,THREE.Mesh[]>();
    this.models.forEach(model=>model.root.traverse(o=>{if(o instanceof THREE.Mesh&&kitGeometry.has(o.geometry)){const list=groups.get(o.geometry)??[];list.push(o);groups.set(o.geometry,list);o.layers.set(31);}}));
    groups.forEach((sources,geometry)=>{const material=(sources[0].material as THREE.MeshStandardMaterial).clone();material.color.set('#ffffff');
      const mesh=new THREE.InstancedMesh(geometry,material,sources.length);mesh.name=`Fleet-${sources[0].name}`;mesh.castShadow=sources[0].castShadow;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(mesh);this.batches.push({mesh,sources});});
    this.chipMesh.name='BoundedImpactChips';this.chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.chipMesh.frustumCulled=false;this.root.add(this.chipMesh);this.present(0);
  }
  setDriver(index:number,style:DriverStyle|null){const previous=this.models[index].setDriver(style?this.drivers.create(style):null);previous?.dispose();if(style)this.driverStyles[index]=style;}
  update(dt:number,control?:(world:GolfCartPhysics)=>void){
    this.physics.advance(dt,control??(world=>{world.carts.forEach((c,i)=>{world.inputs[i]=i===this.selected?this.input:this.pilots[i]?.sample(c,CART_PHYSICS.step)??{throttle:0,steer:0,brake:0,handbrake:false};});}));
    for(const hit of this.physics.impacts){
      const n=Math.min(8,Math.ceil(hit.strength));for(let i=0;i<n;i++){
        const chip=this.chips[this.nextChip++%this.chips.length],a=(this.nextChip*2.39996323)% (Math.PI*2);
        Object.assign(chip,{x:hit.x,y:hit.y,z:hit.z,vx:Math.sin(a)*hit.strength*.24,vy:2+i*.27,vz:Math.cos(a)*hit.strength*.24,life:.8+(i%3)*.2,spin:a});
      }
    }
    this.physics.impacts.length=0;
    this.present(Math.min(dt,.1));
  }
  present(dt:number){
    this.root.updateWorldMatrix(true,false);this.inverseRoot.copy(this.root.matrixWorld).invert();
    this.models.forEach((model,i)=>{
      const c=this.physics.carts[i],angle=c.tumbleAngle;
      // Keep the whole vehicle, wheels and driver above the ground during a roll.
      const lift=Math.max(1-Math.cos(angle),.96*Math.abs(Math.sin(angle))+CART_DIMENSIONS.height*Math.max(0,-Math.cos(angle)));
      model.root.position.set(c.x,c.y+lift*this.physics.scale,c.z);
      model.root.rotation.set(0,c.yaw,angle,'YXZ');
      model.update({time:this.physics.time,steer:c.steer,roll:c.roll,pitch:c.pitch,impact:c.impact,
        speed:c.speed,wheelTravel:c.travel/this.physics.scale,suspension:c.wheels,damage:c.damage});
      model.root.updateWorldMatrix(false,true);
    });
    for(const {mesh,sources} of this.batches){
      let count=0,colorsChanged=false;
      for(const source of sources){
        let visible=true;for(let o:THREE.Object3D|null=source;o&&o!==this.root;o=o.parent)if(!o.visible){visible=false;break;}
        if(!visible)continue;
        this.instanceMatrix.multiplyMatrices(this.inverseRoot,source.matrixWorld);mesh.setMatrixAt(count,this.instanceMatrix);
        const color=(source.material as THREE.MeshStandardMaterial).color,buffer=mesh.instanceColor;
        if(!buffer||buffer.getX(count)!==Math.fround(color.r)||buffer.getY(count)!==Math.fround(color.g)||buffer.getZ(count)!==Math.fround(color.b)){mesh.setColorAt(count,color);colorsChanged=true;}
        count++;
      }
      mesh.count=count;
      mesh.visible=count>0;
      if(count)mesh.instanceMatrix.needsUpdate=true;
      if(colorsChanged&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    this.updateChips(dt);
  }
  private updateChips(dt:number){
    let alive=0;
    for(const p of this.chips){
      p.life=Math.max(0,p.life-dt);if(!p.life)continue;
      p.vy-=12*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;this.dummy.position.set(p.x,p.y,p.z);this.dummy.rotation.set(p.spin+p.life*6,p.life*8,p.spin);this.dummy.scale.setScalar(Math.min(1,p.life*4));
      this.dummy.updateMatrix();this.chipMesh.setMatrixAt(alive++,this.dummy.matrix);
    }
    this.chipMesh.count=alive;this.chipMesh.visible=alive>0;if(alive)this.chipMesh.instanceMatrix.needsUpdate=true;
  }
  get stats(){let driverCalls=0;this.models.forEach(m=>m.socket.traverse(o=>{if(o instanceof THREE.Mesh)driverCalls++;}));return {count:this.models.length,presented:this.models.filter(m=>m.root.visible).length,scale:this.physics.scale,cartTriangles:this.models[0]?.stats.triangles??0,fleetTriangles:this.models.reduce((n,m)=>n+m.stats.triangles,0),fleetDrawCalls:this.batches.length+driverCalls,geometryBuffers:this.kit.parts.length+2,steps:this.physics.steps,droppedTime:this.physics.droppedTime,activeDebris:this.chips.filter(c=>c.life>0).length};}
  dispose(){if(this.disposed)return;this.disposed=true;this.models.forEach(m=>{m.setDriver(null)?.dispose();m.dispose();});this.batches.forEach(b=>{(b.mesh.material as THREE.Material).dispose();b.mesh.dispose();});this.kit.dispose();this.drivers.dispose();this.chipMesh.geometry.dispose();(this.chipMesh.material as THREE.Material).dispose();this.chipMesh.dispose();this.root.removeFromParent();}
}
