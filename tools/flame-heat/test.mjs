import assert from 'node:assert/strict';
import {createServer} from 'vite';
import * as THREE from 'three';
import {readFile} from 'node:fs/promises';
const server=await createServer({appType:'custom',logLevel:'silent',server:{middlewareMode:true,hmr:false,ws:false}});
try{
  const {FlameHeatDistortion,FLAME_HEAT_LIMIT}=await server.ssrLoadModule('/src/flameHeatDistortion.ts');
  const {FlameHeatSamples,attachFlameHeat,getFlameHeatSource}=await server.ssrLoadModule('/src/flameHeatSource.ts');
  const samples=object=>{const out=[];getFlameHeatSource(object)?.write((...p)=>out.push(p));return out;};
  const {writeTorchHeat}=await server.ssrLoadModule('/src/torchHeat.ts');
  const catalogue=JSON.parse(await readFile(new URL('../../public/jak-lab/catalogue.json',import.meta.url),'utf8'));
  const field=(id,name)=>catalogue.particles.find(p=>p.id===id).fields.find(f=>f.field===name);
  const sourceFlame=field(1100,'scale-x'),sourceRadius=field(1099,'r').base;
  const sourceRatio=sourceRadius/(sourceFlame.base+sourceFlame.range*.5);
  for(const scale of [.2,1,2.5]){
    const frames=[0,.17,.99,1,1.01].map(time=>{const result=[];writeTorchHeat((...p)=>result.push(p),time,2,scale,1,7);return result;});
    assert.ok(frames.every(frame=>frame.length>1&&frame.length<=24),'bounded fine ripple stream');
    for(const frame of frames)for(const p of frame){
      assert.ok(Math.abs(p[3]/(.6*scale)-sourceRatio)<1e-8,'ripple/flame ratio matches original Jak definitions 1099/1100');
      assert.equal(p[4],p[3],'source ripples are circular, not whole-plume ellipses');
      assert.ok(p.every(Number.isFinite));
    }
    assert.notDeepEqual(frames[0],frames[1],'ripples travel instead of a stationary whole-flame warp');
  }
  let cold=0;writeTorchHeat(()=>cold++,1,2,1,0,7);assert.equal(cold,0,'extinguished torches have no ripples');
  const {ProceduralFire}=await server.ssrLoadModule('/src/fire-lab/procedural-fire.ts');
  const {Plume,PARCELS,GROUP}=await server.ssrLoadModule('/src/fire-lab/plume.ts');
  const {coalGlow}=await server.ssrLoadModule('/src/fire-lab/coal-glow.ts');
  const {EXHIBITS}=await server.ssrLoadModule('/src/fire-lab/exhibits.ts');
  // Compare the exact data sent to the GPU, including culling bounds. Seeking
  // through a pause or a frame hitch must not change a parcel's trajectory.
  for(const kind of ['torch','bonfire','wall','jet','vortex']){
    const plume=new Plume(19,kind);
    const snapshot=()=>({
      packets:plume.packed.slice(),bounds:plume.bounds.slice(),light:plume.light,
      lower:plume.lower.slice(),upper:plume.upper.slice(),coals:plume.contact?.slice(),
    });
    const end=3.0125;
    plume.update(end);
    const expected=snapshot();
    assert.ok(plume.light>.8&&plume.light<1.2);
    assert.equal(plume.packed.length,4*PARCELS);
    assert.equal(plume.bounds.length,4*PARCELS/GROUP);
    assert.ok(plume.bounds.every(Number.isFinite));
    assert.ok(plume.upper.every((x,i)=>x>plume.lower[i]));
    if(kind==='bonfire')assert.ok(plume.contact.some((x,i)=>i%4===3&&x>0),'the gas heats the coals');
    for(const hz of [30,60,144]){
      for(let i=0;i<hz*end;i++)plume.update(i/hz);
      plume.update(end);
      assert.deepEqual(snapshot(),expected,`${kind} replay at ${hz} Hz`);
    }
    plume.update(end+1/60);
    assert.notDeepEqual(plume.packed,expected.packets,kind+' transports gas');
    assert.notEqual(plume.light,expected.light,kind+' moving heat drives its light');
    plume.update(3600.1);
    plume.update(end);
    assert.deepEqual(snapshot(),expected,kind+' seek');
  }
  for(const [i,{arrangement}] of EXHIBITS.entries()){
    const fire=new ProceduralFire(arrangement,i+1);
    fire.update(1.25);
    const initial=samples(fire),light=fire.lightScale;
    const phases=key=>fire.children.filter(mesh=>mesh.isInstancedMesh)
      .map(mesh=>mesh.material.uniforms[key].value.slice());
    const waves=phases('phases'),folds=phases('folds');
    if(folds.length>1)assert.notDeepEqual(folds[0],folds[1],'adjacent plumes have distinct folds');
    const coals=fire.coals?.slice();
    assert.equal(!!coals,['bonfire','wall','embers','vortex'].includes(arrangement));
    if(coals){
      const bed=new THREE.Mesh(new THREE.CylinderGeometry());
      const material=coalGlow(bed,fire.coals,fire.lengthScale,0);
      assert.equal(bed.children[0].geometry,bed.geometry);
      assert.equal(material.uniforms.sources.value,fire.coals);
      assert.equal(material.defines.SOURCE_COUNT,coals.length/4);
      assert.ok(coals.every((v,i)=>Number.isFinite(v)&&(i%4!==3||v>0)));
      assert.doesNotMatch(material.fragmentShader,/sampler\w*/);
      material.dispose();bed.geometry.dispose();bed.material.dispose();
    }
    assert.ok(initial.length>0&&initial.every(p=>p.every(Number.isFinite)),arrangement+' heat');
    assert.deepEqual(getFlameHeatSource(fire).sprites,fire.children,'all luminous draws follow refraction');
    if(arrangement==='jet')assert.ok(initial.every(([x,y])=>x> -1.9&&y>.5&&y<1.8),'heat follows the horizontal jet');
    for(const {material} of fire.children){
      assert.equal(material.blending,THREE.CustomBlending);
      assert.equal(material.blendSrc,THREE.OneFactor);
      assert.equal(material.blendDst,THREE.OneMinusSrcColorFactor);
      assert.ok(material.depthTest&&!material.depthWrite);
      assert.doesNotMatch(material.vertexShader+material.fragmentShader,/sampler\w*/,'flame emission is texture-free');
      assert.equal(material.uniforms.time.value,1.25);
    }
    fire.update(1.42);assert.notDeepEqual(samples(fire),initial);
    if(coals)assert.notDeepEqual(fire.coals,coals,'coal heat follows the moving gas');
    fire.update(24*3600);
    const late=phases('phases'),lateFolds=phases('folds');
    for(const band of [...late,...lateFolds])assert.ok(band.every(v=>Math.abs(v)<=2*Math.PI));
    fire.update(24*3600+1/144);
    assert.notDeepEqual(phases('phases'),late,'small eddies still move after 24 hours');
    assert.notDeepEqual(phases('folds'),lateFolds,'colour still moves after 24 hours');
    fire.update(1.25);assert.deepEqual(samples(fire),initial,'clock replay reproduces the same heat');
    assert.deepEqual(phases('phases'),waves,'eddy phase follows the level clock');
    assert.deepEqual(phases('folds'),folds,'colour folds follow the level clock');
    assert.deepEqual(fire.coals,coals,'fuel surface follows the level clock');
    assert.equal(fire.lightScale,light,'cast light follows the same clock');
    const resources=fire.children.flatMap(mesh=>mesh.isInstancedMesh
      ? [mesh,mesh.geometry,mesh.material] : [mesh.geometry,mesh.material]);
    const disposed=new Set();
    for(const resource of resources)resource.addEventListener('dispose',()=>disposed.add(resource));
    fire.dispose();assert.equal(disposed.size,resources.length);
  }
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,16/9,.1,500);
  camera.updateMatrixWorld();scene.background=new THREE.Color('#334455');
  const owner=new THREE.Group(),flame=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
  const data=new FlameHeatSamples(2);owner.add(flame);scene.add(owner);data.attach(owner,[flame]);
  data.add(0,0,-10,1,2,1,3);data.add(0,0,-12,1,2,0,3);data.add(0,0,-14,1,2,1,3);data.add(0,0,-15,1,2,1,3);
  assert.equal(samples(owner).length,2,'bounded source buffer ignores cool and overflow samples');
  const pass=new FlameHeatDistortion(),viewport=new THREE.Vector4(0,0,1280,720),scissor=viewport.clone();
  let bound=null,draws=[],copies=0,throwAt=0,test=false;
  const renderer={autoClear:false,shadowMap:{autoUpdate:true,needsUpdate:true},
    getRenderTarget:()=>bound,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    getViewport:v=>v.copy(viewport),getCurrentViewport:v=>v.copy(viewport),setViewport:v=>viewport.copy(v),
    getScissor:v=>v.copy(scissor),setScissor:v=>scissor.copy(v),getScissorTest:()=>test,setScissorTest:v=>{test=v;},
    setRenderTarget:t=>{bound=t;},getDrawingBufferSize:v=>v.set(1280,720),
    copyFramebufferToTexture:()=>{copies++;},render(s,c){
      draws.push({scene:s,mask:c.layers.mask,flame:flame.layers.mask,background:s.background,clear:this.autoClear});
      if(throwAt===draws.length)throw new Error('injected render failure');
    }};
  const render=(target=null,drawWorld)=>{draws=[];scene.updateMatrixWorld(true);return pass.render(renderer,scene,camera,target,drawWorld,false);};
  assert.equal(render(),true);assert.equal(copies,1);assert.equal(draws.length,3);
  assert.equal(draws[0].mask&draws[0].flame,0,'world copy excludes original fire artwork');
  assert.ok(draws[2].mask&draws[2].flame,'fire is drawn after distortion');
  assert.equal(draws[1].clear,false);assert.equal(draws[2].background,null);
  assert.equal(camera.layers.mask,1);assert.equal(flame.layers.mask,1);assert.equal(renderer.autoClear,false);
  assert.ok(scene.background.isColor);assert.equal(renderer.shadowMap.autoUpdate,true);assert.equal(renderer.shadowMap.needsUpdate,true);
  assert.equal(pass.diagnostics.visible,2);
  let callbacks=0;render(null,()=>{callbacks++;renderer.render(scene,camera);return true;});
  assert.equal(callbacks,1);assert.equal(draws.length,3,'existing world compositor is used exactly once');
  const hdr=new THREE.WebGLRenderTarget(640,360,{type:THREE.HalfFloatType});
  render(hdr);assert.deepEqual(pass.diagnostics.copySize,[640,360]);assert.equal(pass.diagnostics.textureType,THREE.HalfFloatType);assert.equal(bound,null);
  hdr.setSize(640.8,360.3);render(hdr);assert.deepEqual(pass.diagnostics.copySize,[640,360],'fractional DPR uses actual integral texel dimensions');
  const savedViewport=viewport.clone(),savedBackground=scene.background;
  for(throwAt=1;throwAt<=3;throwAt++){
    assert.throws(()=>render(hdr),/injected render failure/);
    assert.equal(bound,null);assert.equal(camera.layers.mask,1);assert.equal(flame.layers.mask,1);
    assert.equal(scene.background,savedBackground);assert.deepEqual(viewport,savedViewport);assert.equal(renderer.shadowMap.autoUpdate,true);
  }throwAt=0;
  for(const change of [()=>{owner.visible=false;},()=>{flame.visible=false;},()=>{owner.position.z=250;},()=>{owner.position.x=500;},()=>{scene.fog=new THREE.Fog(0,1,4);},()=>{pass.enabled=false;}]){
    owner.visible=flame.visible=pass.enabled=true;owner.position.set(0,0,0);scene.fog=null;change();
    const before=copies;assert.equal(render(),false);assert.equal(draws.length,0);assert.equal(copies,before);assert.equal(pass.diagnostics.copySize,null);
  }
  owner.visible=flame.visible=pass.enabled=true;owner.position.set(0,0,0);scene.fog=null;
  attachFlameHeat(owner,emit=>{for(let i=0;i<FLAME_HEAT_LIMIT+100;i++)emit(0,0,-10-i*.1,1,2,1,i);},[flame]);
  render();assert.equal(pass.diagnostics.visible,FLAME_HEAT_LIMIT);assert.equal(pass.diagnostics.dropped,100);
  pass.release();assert.equal(pass.diagnostics.visible,0);assert.equal(pass.diagnostics.copySize,null);

  const {TempleBreath,templeTikiPhase}=await server.ssrLoadModule('/src/templeBreath.ts');
  const breath=new TempleBreath(7.1,7.8,0,28);new THREE.Group().add(breath);
  breath.update(6.3,templeTikiPhase(6.3),true);assert.ok(samples(breath.flames).length>5);
  const early=samples(breath.flames);breath.update(7.08,templeTikiPhase(7.08),true);
  assert.ok(samples(breath.flames).every(p=>p[2]>2),'heat follows the travelling cutoff tail');
  breath.update(7.6,templeTikiPhase(7.6),true);assert.equal(samples(breath.flames).length,0);assert.ok(breath.diagnostics.embers>0);
  assert.equal(getFlameHeatSource(breath.embers),undefined,'cooling embers do not emit heat');
  const {SentryFireball}=await server.ssrLoadModule('/src/enemies/fireball.ts');
  const ball=new SentryFireball(new THREE.Vector3(-1,0,0),4);assert.equal(samples(ball).length,1);assert.equal(getFlameHeatSource(ball).sprites.length,3);
  ball.update(.2);assert.equal(samples(ball)[0][6],4);
  const {PuffSystem,PUFF_PRESETS,puffs}=await server.ssrLoadModule('/src/puffs.ts');
  const puffScene=new THREE.Scene(),puff=new PuffSystem(32);puff.attach(puffScene);
  for(const name of ['boomTnt','boomNitro','boomSmoke','torchSmoke'])puff.spawn(PUFF_PRESETS[name],0,0,-10,{seed:8});
  puff.update(.05,camera);assert.equal(puffScene.children.flatMap(samples).length,2,'only the two actual fire bursts emit heat');
  puff.clear();assert.equal(puffScene.children.flatMap(samples).length,0,'clear removes heat too');puffs.clear();
  const {CrateVfx}=await server.ssrLoadModule('/src/crateVfx.ts');
  const painted=new CrateVfx();painted.emit('tnt',new THREE.Vector3(0,0,-10),1,0,true);painted.update(.05);
  assert.ok(painted.root.children.flatMap(samples).length>0,'painted explosive flames also emit heat');
  for(let i=0;i<8;i++)painted.update(.05);assert.equal(painted.root.children.flatMap(samples).length,0,'lingering smoke is cool');
  painted.clear();painted.emit('wood',new THREE.Vector3(0,0,-10),1,0,false);painted.update(.05);
  assert.equal(painted.root.children.flatMap(samples).length,0,'ordinary crate dust has no heat');painted.dispose();
  for(const m of [breath.flames,breath.embers]){m.geometry.dispose();m.material.dispose();}
  ball.dispose();pass.dispose();hdr.dispose();
  console.log('PASS shared flame heat: live sources, travelling tails, extinction, hidden/culled effects, bounded buffers, world→heat→fire ordering, HDR/resize, no extra world draw, state restoration and disposal');
}finally{await server.close();}
