// Render the shipped models, including the ones built in code (moa, cargo bot, marlin). Run against a Vite source server.
// A machine with no graphics card draws in software, in Playwright's own Chromium, when SOFTWARE_GL=1.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.argv[2]||'http://127.0.0.1:5197/';
const output=new URL('../public/enemies/icons/',import.meta.url);await mkdir(output,{recursive:true});
const manifest=JSON.parse(await readFile(new URL('../public/enemies/manifest.json',import.meta.url),'utf8'));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome'})}),errors=[];
try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__enemy-icons',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Enemy model thumbnails</title>'}));
  await page.goto(new URL('__enemy-icons',base).href);
  const only=process.argv.find(a=>a.startsWith('--kind='))?.slice(7).split(',');
  const images=await page.evaluate(async only=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    const {createEnemyVisual}=await import('/src/enemies/runtime.ts');
    const {ENEMY_KINDS}=await import('/src/enemies/types.ts');
    const {Grindosaurus,AngryBall}=await import('/src/enemies/board.ts');
    const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(256,256);renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,30);
    scene.add(new THREE.HemisphereLight(0xbfd4ff,0x8a6b46,1));
    const sun=new THREE.DirectionalLight(0xffe4ae,1.55);sun.position.set(-3,5,4);scene.add(sun);
    const fill=new THREE.DirectionalLight(0xbfd4ff,.6);fill.position.set(3,2,-2);scene.add(fill);
    const images=[];
    for(const kind of [...ENEMY_KINDS,'guardian','grindosaurus','angryball'].filter(kind=>!only||only.includes(kind))){
      const board=kind==='grindosaurus'?new Grindosaurus(new THREE.Vector3(),new THREE.Vector3(0,0,1),4,1.5,.65)
        :kind==='angryball'?new AngryBall(new THREE.Vector3(),new THREE.Vector3(1,0,0),3,4.6,.8,12,7,0):null;
      const visual=board?.visual??(board?{
        group:board.mesh,ready:board.ready,dispose:()=>board.dispose(),
        get diagnostics(){return {status:board.mesh.userData.assetReady?'ready':'error'};},
      }:kind==='guardian'?createEnemyVisual('grunt',{appearance:'tribal'}):createEnemyVisual(kind));
      if(board?.rail)visual.group.add(board.rail.object);
      await visual.ready;
      if(visual.diagnostics.status!=='ready')throw Error(JSON.stringify(visual.diagnostics));
      scene.add(visual.group);
      const feature={snapper:['raise',.48],ironback:['patrol',.41],burrower:['exposed',.4],hunter:['gather',.36],
        mortar:['charge',.48],diver:['lock',.39],sweeper:['high',.64],pouncer:['crouch',.39],
        skimmer:['flare',.53],shade:['stir',.39],keeper:['charge',.69]}[kind];
      if(feature){
        const [state,t]=feature;
        for(let now=0;now<t;now+=1/60)visual.update(1/60,{state,stateTime:now,time:now,speed:0,
          verticalVelocity:0,grounded:kind!=='diver',alive:true,flung:false,aimPitch:.69,warning:now/t,alert:.85});
      }
      // (A marlin is out of sight until it leaps: this is it on its way up, sail out, turned to the camera and without its water.
      // It has to be drawn all along, since one that nobody sees is not posed either.)
      if(kind==='leaper'){
        camera.left=camera.bottom=-9;camera.right=camera.top=9;camera.updateProjectionMatrix();camera.position.set(9,6,12);camera.lookAt(0,0,0);
        for(let t=0;t<.4;t+=1/60){visual.update(1/60,{state:'leap',stateTime:t,time:t,speed:0,verticalVelocity:0,grounded:false,alive:true,flung:false});renderer.render(scene,camera);}
        visual.group.getObjectByName('Marlin water').visible=false;visual.group.rotation.y=-.65;
      }
      scene.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(kind==='leaper'?visual.body:visual.group,true),centre=box.getCenter(new THREE.Vector3());
      const size=box.getSize(new THREE.Vector3()),extent=size.length()*(kind==='angryball'?.37:kind==='grindosaurus'?.44:.52);
      camera.left=camera.bottom=-extent;camera.right=camera.top=extent;camera.updateProjectionMatrix();
      camera.position.copy(centre).add(new THREE.Vector3(3,2.1,4).normalize().multiplyScalar(5));camera.lookAt(centre);
      for(let i=0;i<3;i++)renderer.render(scene,camera);
      images.push({kind,png:renderer.domElement.toDataURL('image/png'),meshes:visual.diagnostics.meshes});
      visual.group.removeFromParent();visual.dispose();
    }
    renderer.dispose();return images;
  },only);
  assert.deepEqual(errors,[]);
  const old=JSON.parse(await readFile(new URL('manifest.json',output),'utf8'));
  const rows=only?old.icons.filter(row=>!only.includes(row.kind)):[];
  const variants=only?(old.variants??[]).filter(row=>!only.includes(row.kind)):[];
  for(const image of images){
    const bytes=Buffer.from(image.png.split(',')[1],'base64');
    assert.ok(bytes.length>3000,'model thumbnail must contain rendered artwork');
    await writeFile(new URL(`${image.kind==='moa'?'moa-clean':image.kind}.png`,output),bytes);
    const special={guardian:'tribal-guardian.glb',grindosaurus:'turtle.glb',angryball:'../moonbone-vault/moonbone-skull.glb'}[image.kind];
    const modelSha256=special?createHash('sha256').update(await readFile(new URL('../'+special,output))).digest('hex'):
      manifest.enemies.find(e=>e.kind===image.kind).sha256;
    (special?variants:rows).push({kind:image.kind,...(image.kind==='moa'?{file:'moa-clean.png'}:{}),modelSha256,
      pngSha256:createHash('sha256').update(bytes).digest('hex'),width:256,height:256});
  }
  rows.sort((a,b)=>manifest.enemies.findIndex(e=>e.kind===a.kind)-manifest.enemies.findIndex(e=>e.kind===b.kind));
  await writeFile(new URL('manifest.json',output),JSON.stringify({source:'Shipped enemy models rendered with Three.js',icons:rows,variants},null,2)+'\n');
  console.log('Rendered shipped enemy model thumbnails.');
}finally{await browser.close();}
