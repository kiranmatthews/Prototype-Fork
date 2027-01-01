// Start Vite, or point BASE_URL to a production build. Uses the real review
// controls and all physics steps. No private test hooks in the shipped lab.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[]});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
page.setDefaultTimeout(160000);
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text());}});
page.on('response',r=>{
  const path=new URL(r.url()).pathname;
  if(r.status()>=400)errors.push([r.status(),path]);
  if(path.includes('/props/trial-clock/'))errors.push(['unwanted time trial artwork',path]);
});
const url=new URL('tools/enemies/motion-review.html',process.env.BASE_URL??'http://127.0.0.1:5291/');
async function open(query){
  url.search=query;
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.querySelector('#time')?.textContent.includes(' s'));
}
// The distance readouts update during fixed ticks, but the contact card and
// move list belong to the rendered pose. Read both after that pose is drawn.
const rendered=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
async function measure(kind){
  const check=await page.evaluate(async kind=>{
    const el=id=>document.getElementById(id),text=id=>el(id).textContent;
    const rect=id=>el(id).getBoundingClientRect();
    const role=el('role');
    role.value=kind;role.dispatchEvent(new Event('change'));
    el('step').click();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const floor=rect('stage').top+parseFloat(el('scale-guide').style.getPropertyValue('--floor'));
    const cap=Math.min(rect('hero-line').top,rect('enemy-line').top);
    const hero=parseFloat(text('hero-size')),foe=parseFloat(text('enemy-size')),pct=parseFloat(text('relative-size'));
    return {kind,hero,foe,pct,top:cap-rect('card').bottom,feet:rect('scale-summary').top-floor,
      contact:text('contact-size'),span:text('span-size'),overflow:document.documentElement.scrollWidth-innerWidth};
  },kind);
  const msg=JSON.stringify(check);
  assert.ok(Number.isFinite(check.hero)&&check.hero>0,msg);
  assert.ok(check.foe>.1&&check.foe<7&&Math.abs(check.pct-100*check.foe/check.hero)<1.1,msg);
  assert.match(check.contact,/\d\.\d{2} m/,msg);
  assert.match(check.span,/\d\.\d{2} m/,msg);
  assert.ok(check.top>=0&&check.feet>=0&&check.overflow<=1,msg);
  return check;
}
async function run(kind,setup='flat',pace='',freeze=false){
  const result=await page.evaluate(({kind,setup,pace,freeze})=>{
    const el=id=>document.getElementById(id),text=id=>el(id).textContent;
    const choose=(id,value)=>{el(id).value=value;el(id).dispatchEvent(new Event('change'));};
    el('freeze').checked=freeze;
    if(el('role').value!==kind)choose('role',kind);
    if(el('setup').value!==setup)choose('setup',setup);
    if(pace&&el('pace').value!==pace)choose('pace',pace);
    el('reset').click();
    const start=parseFloat(text('to-post'));
    el('finish-pass').click();
    const result={kind,setup,pace:el('pace').value,start,at:parseFloat(text('to-post')),
      lock:text('lock'),change:text('change'),touch:text('touch'),outcome:text('observation'),
      travel:text('travel'),desc:text('setup-info'),controls:text('pass'),link:el('play-encounter').href};
    if(freeze)el('freeze').checked=false;
    return result;
  },{kind,setup,pace,freeze});
  const msg=JSON.stringify(result);
  console.log(msg);
  assert.ok(Number.isFinite(result.start)&&result.start>0,msg);
  assert.doesNotMatch(msg,/NaN|undefined|Infinity/);
  assert.ok(result.travel.length>3&&result.desc.includes(setup==='flat'?'Default':'Wharf'),msg);
  assert.ok(result.outcome.length>10,msg);
  assert.equal(new URL(result.link).searchParams.get('foe'),setup==='group'?'patrolGroup':setup==='omni'?kind==='burst'?'laser360':'sentry360':kind,msg);
  if(pace)assert.equal(result.pace,pace,msg);
  if(!freeze){assert.ok(result.at<0,msg);assert.equal(result.controls,'Replay',msg);}
  return result;
}
try{
  await open('?kind=grunt&view=scale');
  await page.waitForFunction(()=>document.querySelector('#hero-size')?.textContent.includes(' m'));
  const kinds=await page.locator('#role option').evaluateAll(options=>options.map(o=>o.value));
  assert.ok(kinds.length>0);
  assert.equal(new Set(kinds).size,kinds.length);
  const sizes={};
  for(const kind of kinds)sizes[kind]=await measure(kind);
  if(process.env.PRINT_SIZES)console.log('Sizes',JSON.stringify(sizes));
  for(const value of Object.values(sizes))assert.equal(value.hero,sizes.grunt.hero);
  assert.ok(sizes.grunt.pct<sizes.striker.pct&&sizes.turtle.pct<sizes.guard.pct);
  console.log('PASS both measurements and screen clearance on every standing pose');
  await page.click('#range');
  const flat={},wharf={};
  for(const setup of ['flat','wharf']){
    for(const kind of kinds)(setup==='wharf'?wharf:flat)[kind]=await run(kind,setup);
  }
  for(const k of ['burst','sentry'])await run(k,'omni');
  for(const setup of [flat,wharf]){
    const p=setup.striker;
    assert.ok(parseFloat(p.lock)>parseFloat(p.touch),JSON.stringify(p));
    assert.match(p.outcome,/after lock/);
  }
  for(const setup of [flat,wharf]){
    assert.equal(setup.airlane.lock,'—','floor shadow is not an aim lock');
    assert.equal(setup.jet.lock,'—','a sweep does not track the rider');
    assert.ok(parseFloat(setup.sideswipe.touch)<-5,JSON.stringify(setup.sideswipe));
    assert.match(setup.sideswipe.outcome,/Sideways shove/);
  }
  assert.match(flat.roadblock.outcome,/Speed cut/);
  assert.match(flat.railRider.outcome,/Grind interrupted/);
  assert.equal(flat.skimmer.pace,'swim');
  const group=await run('striker','group');
  assert.notEqual(group.link,wharf.striker.link);
  assert.match(group.travel,/Chase [\d.]+ m/);
  await run('grunt','wharf','ride');
  const edges=await page.evaluate(()=>[2.85,.95].map(x=>{
    const el=id=>document.getElementById(id);
    el('x').value=x;
    el('pass').click();el('finish-pass').click();
    return el('touch').textContent;
  }));
  // Closest separation on the actual player tick is .922 vs .959 m,
  // either side of a .94 m contact. Updating the walker first inverts both.
  assert.notEqual(edges[0],'—');
  assert.equal(edges[1],'—');
  const coast=await run('striker','flat','charge');
  assert.equal(coast.touch,'—');
  for(const pace of ['downhill','grind']){
    const fast=await run('sentry','wharf',pace);
    assert.equal(fast.lock,'—','a fast board should pass the sight before lock');
    await rendered();
    assert.match(await page.locator('#moves').textContent(),/Spin.*Stomp/);
    assert.equal(await page.locator('#pace').inputValue(),pace);
  }
  const stopped=await run('striker','flat','run',true);
  assert.equal(stopped.touch,flat.striker.touch);
  assert.equal(stopped.at,parseFloat(stopped.touch));
  await rendered();
  assert.match(await page.locator('#contact').textContent(),/contact/i);
  await page.locator('#finish-pass').click();
  assert.equal(await page.locator('#pass').textContent(),'Replay');
  const dodge=await page.evaluate(()=>{
    const el=id=>document.getElementById(id);
    el('freeze-lock').checked=true;
    el('pass').click();el('finish-pass').click();
    const lock=el('lock').textContent,at=el('to-post').textContent,paused=el('play').textContent;
    el('step').click();
    const elapsed=el('observation').textContent;
    el('dodge').click();el('finish-pass').click();
    el('freeze-lock').checked=false;
    return {lock,at,paused,elapsed,touch:el('touch').textContent};
  });
  assert.equal(dodge.at,flat.striker.lock);
  assert.equal(dodge.lock,dodge.at);
  assert.equal(dodge.paused,'Play');
  assert.match(dodge.elapsed,/1 tick/);
  assert.equal(dodge.touch,'—');
  await page.click('#scale');
  const changeStance=async key=>{
    await page.selectOption('#reference-pose',key);
    await page.waitForFunction(()=>document.querySelector('#hero-size')?.textContent.includes(' m'));
    assert.equal(await page.inputValue('#reference-pose'),key);
    assert.equal(new URL(page.url()).searchParams.get('reference'),key==='idle'?null:key);
    return measure('roadblock');
  };
  const riding=await changeStance('ride'),charging=await changeStance('charge'),standing=await changeStance('idle');
  console.log('Stances',JSON.stringify({riding,charging,standing}));
  assert.ok(charging.hero<riding.hero&&charging.pct>riding.pct);
  assert.equal(standing.hero,sizes.grunt.hero);
  await page.setViewportSize({width:390,height:844});
  await changeStance('charge');
  await page.selectOption('#reference-pose','ride');
  const after=await changeStance('idle');
  assert.equal(after.hero,standing.hero);
  assert.equal(new URL(page.url()).searchParams.has('reference'),false);
  for(const k of ['grunt','turtle','striker','grindosaurus','cable','dropper','swoop','airlane'])await measure(k);
  await open('?kind=burst&view=range&pace=ride&setup=omni');
  assert.equal(await page.inputValue('#pace'),'ride');
  assert.equal(await page.inputValue('#setup'),'omni');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.locator('#finish-pass').click();
  assert.equal(await page.locator('#pass').textContent(),'Replay');
  await open('?kind=sentry&view=range&setup=editor&omni=1&fireRange=29&phase=1.15&wake=20');
  assert.equal(await page.inputValue('#setup'),'editor');
  assert.match(await page.textContent('#travel'),/5\.8–29 m · 360°/);
  assert.match(await page.textContent('#setup-info'),/wake 20 m/);
  await page.locator('#finish-pass').click();
  assert.equal(await page.locator('#pass').textContent(),'Replay');
  assert.ok(parseFloat(await page.textContent('#change'))<20,'observe the earlier wake limit');
  await page.selectOption('#role','grunt');
  assert.equal(new URL(page.url()).searchParams.has('fireRange'),false,'settings must not bleed between types');
  await page.selectOption('#setup','corridor');
  assert.match(await page.textContent('#travel'),/±[\d.]+ m .* [\d.]+ m\/s/);
  await page.locator('#finish-pass').click();
  // Visit the live list. The team can move an encounter between courses
  // without having to update track names or positions in the test.
  await page.click('#browse-courses');
  await page.waitForFunction(()=>!document.querySelector('#course').disabled);
  const placements=await page.evaluate(async()=>{
    const el=id=>document.getElementById(id),roleByName=new Map(Array.from(el('role').options,o=>[o.textContent,o.value]));
    const choose=(node,value)=>{node.value=value;node.dispatchEvent(new Event('change'));};
    const course=el('course'),post=el('placement'),card=el('post-card'),test=el('test-placement');
    const found=[],empty=[],practise=el('practise-placement');
    for(const {value:id} of course.options){
      choose(course,id);
      if(!test.disabled||!practise.hidden||practise.hasAttribute('href'))throw Error('A stale encounter was selectable during a course change');
      const until=performance.now()+20000;
      while(el('course-status').textContent.includes('Reading')&&performance.now()<until)
        await new Promise(resolve=>setTimeout(resolve,30));
      const count=post.options.length;
      if(new URL(el('play-course').href).searchParams.get('level')!==id)throw Error('Wrong course link '+id);
      if(!count){
        if(!test.disabled||!post.disabled||!card.hidden||!el('course-status').textContent.includes('No enemy'))
          throw Error('Empty course failed '+id);
        empty.push(id);
        continue;
      }
      if(test.disabled||post.disabled||card.hidden)throw Error('Missing encounter '+id);
      for(const {value:index} of post.options){
        choose(post,index);
        const href=new URL(practise.href),target=new URL(el('play-course').href),key=href.searchParams.get('encounter');
        if(practise.hidden||!key?.startsWith(index+'-')||!el('post-run').textContent)
          throw Error('Invalid practice entry '+id+' '+index);
        href.searchParams.delete('encounter');
        if(href.origin!==target.origin||href.pathname!==target.pathname||
           href.searchParams.toString()!==target.searchParams.toString()||!href.searchParams.has('playtest'))
          throw Error('Wrong practice course '+id);
        const name=el('post-heading').textContent,reach=el('post-reach').textContent;
        const timing=el('post-timing').textContent,kind=roleByName.get(name);
        if(!kind||!reach||/NaN|undefined|Infinity/.test(card.textContent)||el('courses').scrollWidth>el('courses').clientWidth+1)
          throw Error([id,index,name,reach].join(' '));
        found.push({id,index,kind,timing,reach});
      }
    }
    return {found,empty,courses:course.options.length};
  });
  const {found,empty,courses}=placements;
  assert.ok(found.length>0);
  console.log('PASS',courses,'courses including',empty.length,'empty and',found.length,'placements');
  const samples=[found[0],found.find(c=>c.kind==='grindosaurus'),found.find(c=>c.kind==='airlane'),
    found.find(c=>c.kind==='striker'),found.at(-1)];
  for(const {id,index,kind,timing,reach} of new Set(samples.filter(Boolean))){
    await page.selectOption('#course',id);
    await page.waitForFunction(()=>!document.querySelector('#placement').disabled);
    await page.selectOption('#placement',index);
    await page.click('#test-placement');
    const q=new URL(page.url()).searchParams;
    assert.equal(q.get('course'),id);
    assert.equal(q.get('post'),index);
    assert.equal(q.get('kind'),kind);
    assert.equal(await page.textContent('#travel'),reach);
    await page.click('#finish-pass');
    assert.equal(await page.textContent('#pass'),'Replay');
    if(kind==='grindosaurus'){
      const coverage=timing.match(/\d+%/)[0];
      await rendered();
      assert.ok((await page.textContent('#moves')).includes(coverage));
    }
    await page.click('#browse-courses');
    await page.waitForFunction(()=>!document.querySelector('#placement').disabled);
    assert.equal(await page.inputValue('#course'),id);
    assert.equal(await page.inputValue('#placement'),index);
  }
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('#courses').open);
  assert.deepEqual(errors,[]);
  console.log('PASS',kinds.length,'roles, default and Wharf approaches, both omni variants, freeze, dodge, mobile, deep links');
}finally{
  await browser.close();
}
