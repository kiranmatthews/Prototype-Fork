import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:5173/');
const out = process.argv[3];
if (out) await mkdir(out, {recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage({viewport:{width:1280,height:720},locale:'en-US',reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type()==='error') errors.push(m.text()); });
  await page.goto(new URL('roo-type-lab.html',base).href, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.rooTypeLab?.ready,null,{timeout:90000});
  const proof = await page.evaluate(async () => {
    const painter = window.rooTypeLab.painter;
    const canvas = document.createElement('canvas'); canvas.width=1152;canvas.height=704;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#191b21';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.textAlign='center';ctx.font='600 13px system-ui';ctx.fillStyle='#c7c9cd';
    ctx.fillText('GOLD',288,26);ctx.fillText('BONUS',864,26);
    const rows=[['BONE MAN','en'],['FRANÇAIS · ESPAÑOL','fr'],['PORTUGUÊS · LÄDT','pt-BR'],['日本語　読み込み中','ja'],['简体中文　正在加载','zh-Hans'],['存　骨　道　直','ja'],['存　骨　道　直','zh-Hans']];
    const draw=async(target,text,x,y,opts)=>{
      for(let i=0;i<250;i++){if(painter.draw(target,text,x,y,opts))return;await new Promise(r=>setTimeout(r,40));}
      throw Error('No painted run for '+text+' / '+opts.language);
    };
    for(const [i,[raw,language]] of rows.entries()){
      const text=raw.replaceAll('　',' ');
      for(const [j,palette] of ['counter','bonus'].entries()){
        await draw(ctx,text,288+j*576,78+i*89,{size:i?55:64,align:'center',maxWidth:520,palette,language,lightPosition:0});
      }
    }
    ctx.textAlign='left';ctx.font='500 12px system-ui';ctx.fillStyle='#b8bbc2';
    ctx.fillText('JP',28,78+5*89+4);ctx.fillText('SC',28,78+6*89+4);
    const sample=async(language,frame,palette)=>{
      const c=document.createElement('canvas');c.width=260;c.height=120;const gx=c.getContext('2d',{willReadFrequently:true});
      await draw(gx,'É道',130,60,{size:83,maxWidth:244,align:'center',palette,language,lightPosition:frame});
      return gx.getImageData(0,0,c.width,c.height).data;
    };
    const neutral=await sample('ja',0,'counter'),left=await sample('ja',-1,'counter'),right=await sample('ja',1,'counter');
    const sc=await sample('zh-Hans',0,'counter'),bonus=await sample('ja',0,'bonus');
    let ink=0,alphaDrift=0,lightChange=0,regionChange=0,paletteChange=0;
    for(let i=0;i<neutral.length;i+=4){
      if(neutral[i+3]>75)ink++;
      if([left,right,bonus].some(frame=>Math.abs(frame[i+3]-neutral[i+3])>1))alphaDrift++;
      if(Math.abs(left[i+2]-right[i+2])>5)lightChange++;
      if(Math.abs(sc[i+3]-neutral[i+3])>25)regionChange++;
      if(Math.abs(bonus[i]-neutral[i])>20)paletteChange++;
    }
    return {png:canvas.toDataURL().split(',')[1],ink,alphaDrift,lightChange,regionChange,paletteChange};
  });
  if(out) await writeFile(path.join(out,'preview.png'),Buffer.from(proof.png,'base64'));
  const {png,...stats}=proof;
  assert.ok(stats.ink>1000);
  assert.ok(stats.lightChange>20,JSON.stringify(stats));assert.ok(stats.regionChange>15,JSON.stringify(stats));
  assert.ok(stats.paletteChange>500,JSON.stringify(stats));assert.equal(stats.alphaDrift,0,JSON.stringify(stats));
  await page.goto(base.href,{waitUntil:'commit'});
  await page.waitForFunction(()=>window.__game&&!document.getElementById('game-startup')&&!window.__game.gameFlow.transitionActive,null,{timeout:180000});
  assert.match(await page.locator('.hud-build').textContent(),/Codex\/sol fork/);
  await page.locator('.game-screen-launch button',{hasText:'OPTIONS'}).click();
  await page.locator('.game-language').click();
  for(const code of ['fr','es','pt-BR','ja','zh-Hans','ko']){
    await page.locator('[data-language="'+code+'"] .roo-menu-label[data-ready]').waitFor();
  }
  if(out)await page.screenshot({path:path.join(out,'language-picker.png')});
  for(const code of ['ja','zh-Hans','fr']){
    if(code!=='ja')await page.locator('.game-language').click();
    await page.locator('[data-language="'+code+'"]').click();
    await page.locator('.game-screen-options .game-panel-title .roo-menu-label[data-ready]').waitFor();
    assert.equal(await page.locator('.game-screen-options .roo-menu-native').count(),0,code);
    await page.waitForFunction(()=>!document.querySelector('[data-roo-menu-pending]'));
    if(out)await page.screenshot({path:path.join(out,'options-'+code+'.png')});
  }
  await page.setViewportSize({width:844,height:390});
  await page.locator('.game-language').click();
  await page.locator('[data-language="ja"]').click();
  await page.locator('.game-screen-options .game-panel-title .roo-menu-label[data-ready]').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(out)await page.screenshot({path:path.join(out,'options-handheld.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS native menu lettering, regional forms, gold/bonus palettes and three painted light states',stats);
}finally{await browser.close();}
