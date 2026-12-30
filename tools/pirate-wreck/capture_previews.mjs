import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/Users/kiki/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const base=process.argv[2]||'http://127.0.0.1:5178/';
const browser=await chromium.launch({headless:true,channel:'chrome'}),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const id='drowned-crown', eye=[-42,26,-82], look=[0,15,-176];
 await page.goto(`${base}?playtest&level=${id}`);await page.waitForFunction(id=>window.__game?.getCurrentLevel().id===id&&!window.__game.gameFlow.blocksGameplay,id,{timeout:90000});
 const image=await page.evaluate(async({eye,look})=>{
  const THREE=await import('/node_modules/three/build/three.module.js'),g=window.__game;g.gameFlow.showPause({levelName:g.getLevel().name,inWarpRoom:false});
  const camera=new THREE.PerspectiveCamera(58,16/9,.1,700);camera.position.set(...eye);camera.lookAt(...look);camera.updateMatrixWorld(true);
  const target=new THREE.WebGLRenderTarget(960,540);target.texture.colorSpace=THREE.SRGBColorSpace;const prev=g.renderer.getRenderTarget(),bytes=new Uint8Array(960*540*4),canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
  g.renderer.setRenderTarget(target);g.renderer.clear();g.renderer.render(g.scene,camera);g.renderer.readRenderTargetPixels(target,0,0,960,540,bytes);g.renderer.setRenderTarget(prev);target.dispose();
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(960,540);for(let y=0;y<540;y++)img.data.set(bytes.subarray((539-y)*960*4,(540-y)*960*4),y*960*4);ctx.putImageData(img,0,0);return canvas.toDataURL('image/jpeg',.92).split(',')[1];
 },{eye,look});
 await writeFile(new URL(`../../public/level-previews/${id}.jpg`,import.meta.url),Buffer.from(image,'base64'));console.log(`Captured ${id}`);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
