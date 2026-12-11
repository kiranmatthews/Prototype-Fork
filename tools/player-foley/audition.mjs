// Standalone, offline review of the exact Web Audio regions in a release.
// Usage: node tools/player-foley/audition.mjs /tmp/Boneman.html
import { readFileSync, writeFileSync } from 'node:fs';
const target = process.argv[2];
if (!target) throw Error('Supply an output file outside the project');
const read = (path) => readFileSync(new URL('../../' + path, import.meta.url));
const bank = JSON.parse(read('src/playerFoley.json'));
const packed = Object.fromEntries(
  Object.keys(bank).map((name) => [name, read('public/sfx/player/' + name + '.flac').toString('base64')]),
);

writeFileSync(
  target,
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boneman · Player sound library</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;--ink:#101310;--fg:#f6f4e9;--dim:#b1b9ae;--line:#41453e;--acid:#d4ff53;--panel:#1b1f1b;--peach:#ffad86}
body{background:var(--ink);color:var(--fg);margin:0;font:16px Arial,sans-serif}
main{width:min(1060px,93%);margin:0 auto;padding:30px 0}
header,footer,.strip,.row,nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header,footer,.strip{justify-content:space-between}
header{border-bottom:1px solid var(--line);padding-bottom:20px}
strong{font-weight:1000;letter-spacing:-1.7px;font-size:25px;font-style:italic}
small,output,label,.strip,footer,b{font:600 12px ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase;color:var(--dim)}
b{color:var(--acid)}
nav{gap:0;border-bottom:1px solid var(--line);margin:18px 0 22px}
button,input{font:inherit;accent-color:var(--acid)}
button{background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:13px;cursor:pointer;font-weight:600}
button:hover{border-color:var(--acid)}
:focus-visible{outline:3px solid var(--peach);outline-offset:3px}
nav button{background:none;color:var(--dim);border:none;border-radius:0;padding:12px 22px 14px 0;margin-right:12px}
nav button[aria-pressed=true]{color:var(--acid);box-shadow:inset 0 -3px var(--acid)}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:15px;padding:22px 26px;margin:24px 0 0}
h1{font-size:clamp(29px,5vw,56px);letter-spacing:-.052em;margin:10px 0 11px;line-height:1.03;overflow-wrap:anywhere}
#details{color:var(--peach)}
canvas{display:block;width:100%;height:104px;background:var(--ink);border-radius:6px}
.row{margin-top:15px}
.row button{min-width:82px}
#play,.grid button[aria-pressed=true]{background:var(--acid);color:var(--ink);border-color:var(--acid)}
#play{min-width:115px}
label{margin-left:auto;display:flex;gap:14px;align-items:center}
.grid{display:grid;gap:7px;grid-template-columns:repeat(auto-fit,minmax(123px,1fr))}
.grid button{min-height:50px;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;font-size:15px}
.grid button span{opacity:.72;font:12px ui-monospace,monospace}
#takes{grid-template-columns:repeat(auto-fill,minmax(155px,1fr))}
h2{font:600 12px ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;margin:22px 0 11px}
footer{padding:18px 0;margin-top:24px;border-top:1px solid var(--line);line-height:1.6;font-size:11px}
[hidden]{display:none!important}
@media(max-width:560px){main{padding-top:16px}.panel{padding:15px}canvas{height:78px}.grid,#takes{grid-template-columns:repeat(2,1fr)}label{margin:0}.row{gap:10px}strong{font-size:22px}nav button{padding-right:7px}}
</style>
<main>
<header><strong>BONEMAN <b> / &nbsp; PLAYER SFX</b></strong><small id="counts"></small></header>
<section class="panel">
<div class="strip"><b id="cue"></b><span id="details"></span></div>
<h1 id="title"></h1>
<canvas id="wave" aria-label="Waveform and playback position"></canvas>
<div class="row"><button id="play">▶ Play</button><button id="stop">Stop</button>
<label>Level<input type="range" id="level" min="0" max="1" value=".65" step=".01"></label>
<output id="state" aria-live="polite">Ready</output></div>
</section>
<nav aria-label="Sound families" id="tabs"></nav>
<section id="material"><h2>Surface</h2><div class="grid" id="surfaces"></div></section>
<h2 id="group"></h2><div class="grid" id="takes"></div>
<footer><span>Space plays or stops &nbsp; · &nbsp; ← → change surface</span><span>Mono FLAC &nbsp; / &nbsp; 32 kHz &nbsp; / &nbsp; offline</span></footer>
</main>
<script>
const banks=${JSON.stringify(bank)};
const encoded=${JSON.stringify(packed)};
const el=id=>document.getElementById(id);
const surfaces=Object.keys(banks).filter(k=>banks[k][k+'.roll']);
const titles={stone:'Rock',dirt:'Dirt path',wood:'Wood boards',cloud:'Clouds',water:'Shallows',mud:'Mud & goo'};
const labels={walk:'Walk',run:'Run',palm:'Crawl',fall:'Body impact',roll:'Wheels',scrape:'Slide'};
const groups=['Surfaces','Actions','Voice'];
let group=0,surface=surfaces[0],key='walk0',ac,bus,playing,sequence=0,frame;
const cache=new Map(), canvas=el('wave'),pen=canvas.getContext('2d');
const bank=()=>group===0?surface:group===1?'actions':'reactions';
const cue=()=>group===0?surface+'.'+key:key;
const title=s=>titles[s]||s[0].toUpperCase()+s.slice(1);
const describe=k=>{
  if(group!==0)return title(k.replace(/([A-Z0-9])/g,' $1').replace(/([a-z])([A-Z])/g,'$1 $2'));
  const [,base,n]=k.match(/^([a-z]+)([0-9]?)$/);
  return labels[base]+(n?' '+(Number(n)+1):'');
};
el('counts').textContent=Object.values(banks).reduce((n,list)=>n+Object.keys(list).length,0)+' cues  /  '+surfaces.length+' surfaces';
function buttons(id,items,label,selected,action){
  const root=el(id);
  if(root.childElementCount!==items.length){
    root.replaceChildren();
    for(const [i,item] of items.entries()){
      const btn=document.createElement('button');
      btn.textContent=label(item);
      const tag=document.createElement('span');
      if(id==='surfaces')tag.textContent=String(i+1).padStart(2,'0');
      else if(id==='takes'&&banks[bank()][group?item:surface+'.'+item][2])tag.textContent='↻';
      if(tag.textContent)btn.append(tag);
      btn.onclick=()=>action(item);
      root.append(btn);
    }
  }
  items.forEach((item,i)=>root.children[i].setAttribute('aria-pressed',String(item===selected)));
}
function changeSurface(id){surface=id;refresh();play()}
function refresh(){
  const [start,length,loop]=banks[bank()][cue()];
  el('cue').textContent=cue();
  el('details').textContent=(loop?'Loop':'One shot')+'  /  '+length.toFixed(3)+' s';
  el('title').textContent=(group?'':title(surface)+' · ')+describe(key);
  buttons('tabs',groups,v=>v,groups[group],v=>{
    if(groups[group]===v)return;
    stop();group=groups.indexOf(v);key=group?Object.keys(banks[bank()])[0]:'walk0';
    refresh();display();
  });
  el('material').hidden=group!==0;
  buttons('surfaces',surfaces,title,surface,changeSurface);
  el('group').textContent=group?'Select a cue':'Movement and take';
  buttons('takes',Object.keys(banks[bank()]).map(v=>group?v:v.split('.')[1]),describe,key,v=>{key=v;refresh();play()});
}
function audio(){
  if(!ac){
    ac=new AudioContext();
    bus=ac.createGain();bus.gain.value=+el('level').value;bus.connect(ac.destination);
  }
  return ac;
}
function decode(id){
  if(!cache.has(id)){
    const bytes=Uint8Array.from(atob(encoded[id]),s=>s.charCodeAt(0));
    cache.set(id,audio().decodeAudioData(bytes.buffer));
  }
  return cache.get(id);
}
let bars=[];
function draw(progress=0){
  const w=canvas.width,h=canvas.height;
  pen.clearRect(0,0,w,h);
  for(let i=0;i<bars.length;i++){
    const x=i*w/bars.length,amp=Math.max(1,bars[i]*h*.59);
    pen.fillStyle=x/w<progress?'#d4ff53':'#83937a';
    pen.fillRect(x,h/2-amp,w/bars.length*.7,2*amp);
  }
  if(progress){pen.fillStyle='#fff';pen.fillRect(w*progress,0,2,h)}
}
async function display(){
  const id=cue(), [at,len]=banks[bank()][id];
  try{
    const buf=await decode(bank());
    if(cue()!==id)return;
    canvas.width=Math.floor(canvas.clientWidth*2);canvas.height=208;
    const pcm=buf.getChannelData(0),start=Math.round(at*buf.sampleRate),n=Math.round(len*buf.sampleRate);
    const size=Math.max(1,Math.floor(n/(canvas.width/7)));
    bars=[];
    for(let i=0;i<n;i+=size){
      let peak=0;
      for(let j=i;j<Math.min(n,i+size);j++)peak=Math.max(peak,Math.abs(pcm[start+j]));
      bars.push(peak);
    }
    draw();return buf;
  }catch(error){el('state').textContent='FLAC decoding failed'}
}
function stop(){
  sequence++;cancelAnimationFrame(frame);
  if(playing){
    const {node,level}=playing;playing=null;
    level.gain.setTargetAtTime(0,ac.currentTime,.008);
    node.stop(ac.currentTime+.05);
  }
  el('state').textContent='Ready';el('play').textContent='▶ Play';draw();
}
async function play(){
  stop();const run=sequence;
  await audio().resume();
  if(run!==sequence)return;
  const buf=await display();
  if(!buf||run!==sequence)return;
  const [start,length,loop]=banks[bank()][cue()];
  const node=ac.createBufferSource(),level=ac.createGain();
  node.buffer=buf;node.connect(level);level.connect(bus);
  const now=ac.currentTime;
  if(loop){
    level.gain.value=0;level.gain.setTargetAtTime(1,now,.008);
    node.loop=true;node.loopStart=start;node.loopEnd=start+length;node.start(now,start);
  }else node.start(now,start,length);
  playing={node,level};
  el('state').textContent=loop?'Looping':'Playing';
  el('play').textContent='↺ Replay';
  node.onended=()=>{node.disconnect();level.disconnect();if(run===sequence){playing=null;stop()}};
  function tick(){
    if(run!==sequence)return;
    const progress=(ac.currentTime-now)/length;
    draw(loop?progress%1:Math.min(1,progress));frame=requestAnimationFrame(tick);
  }
  tick();
}
el('play').onclick=play;el('stop').onclick=stop;
el('level').oninput=()=>{if(bus)bus.gain.setTargetAtTime(+el('level').value,ac.currentTime,.01)};
document.onkeydown=e=>{
  if(e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)playing?stop():play()}
  if(!group&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    changeSurface(surfaces[(surfaces.indexOf(surface)+(e.key==='ArrowLeft'?-1:1)+surfaces.length)%surfaces.length]);
  }
};
refresh();display();
</script></html>`,
);
