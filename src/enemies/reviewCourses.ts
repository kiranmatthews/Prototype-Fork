import { courses, coursePlacements } from './coursePlacements';
import { ENEMY_NAMES, BOARD_OPPONENTS } from './catalog';
import { metres, reachText } from './placementGuide';
import { reviewPath } from './corridor';
import { approachSpeeds } from './reviewPass';
import type { CustomComponent } from '../level';

const el=(id:string)=>document.getElementById(id)!;
const select=(id:string)=>el(id) as HTMLSelectElement;
const course=select('course'), post=select('placement');
const play=el('play-course') as HTMLAnchorElement;
const test=el('test-placement') as HTMLButtonElement;
const name=(c:CustomComponent)=>c.t==='grindosaurus'?BOARD_OPPONENTS.grindosaurus.name:ENEMY_NAMES[c.foe??'grunt'];
const kind=(c:CustomComponent)=>c.t==='grindosaurus'?c.t:c.foe??'grunt';
const number=(n:number)=>String(n+1).padStart(2,'0');
let latest=0,rows:CustomComponent[]=[];
courses.forEach(({levelId,name},i)=>course.add(new Option(number(i)+'  '+name,levelId)));

function details(){
  const c=rows[post.selectedIndex];
  const pace=approachSpeeds();
  el('post-heading').textContent=name(c);
  el('post-reach').textContent=reachText(kind(c),c);
  el('post-location').textContent='XYZ  '+c.p.map(n=>+n.toFixed(2)).join('   ')+' m   ·   '+(c.yaw??0)+'°';
  const settings=[
    c.aloft&&'fixed height',c.terrainSupports&&'follows terrain',c.carry,
    c.windup&&'windup '+c.windup+' s',c.recovery&&'recovery '+c.recovery+' s',
    c.cycle&&'cycle '+c.cycle+' s',c.phase&&'phase '+c.phase+' s',
    c.t==='grindosaurus'&&'grind '+Math.round(100*(c.coverage??.65))+'%',
  ].filter(Boolean);
  el('post-timing').textContent=settings.join(' · ');
  const wake=c.wake;
  el('post-wake').textContent=wake?'Wake at '+metres(wake):'Active from level start';
  el('post-times').hidden=!wake;
  if(wake){
    const modes:[string,number][]=kind(c)==='skimmer'?[['Swim',pace.swim]]:[['Run',pace.run],['Cruise',pace.ride],['Charged',pace.charge]];
    const times=el('post-speeds');
    times.replaceChildren();
    for(const [label,pace] of modes){
      const cell=document.createElement('div'),time=document.createElement('strong'),mode=document.createElement('small');
      mode.textContent=label+' · '+pace+' m/s';
      time.textContent=(wake/pace).toFixed(2)+' s';
      cell.append(mode,time);
      times.append(cell);
    }
  }
}

async function read(index=0){
  const id=course.value, ticket=++latest;
  rows=[];
  post.replaceChildren();
  post.disabled=test.disabled=true;
  el('post-card').hidden=true;
  const status=el('course-status');
  status.textContent='Reading placements…';
  play.href='./?playtest&level='+encodeURIComponent(id);
  try{
    const data=await coursePlacements(id);
    if(ticket!==latest)return;
    rows=data;
    for(const [i,c] of data.entries()){
      const title=c.nm?.trim()||name(c);
      post.add(new Option(number(i)+'  '+title,String(i)));
    }
    status.textContent=data.length?data.length+' placement'+(data.length===1?'':'s')+' in source order':'No enemy placements on this course.';
    if(!data.length)return;
    if(data[index])post.selectedIndex=index;
    post.disabled=test.disabled=false;
    el('post-card').hidden=false;
    details();
  }catch{
    if(ticket===latest)status.textContent='Course unavailable. Choose another course or reopen to retry.';
  }
}

export function browse(query:URLSearchParams,load:(q:URLSearchParams)=>void){
  const selected=query.get('course');
  if(courses.some(c=>c.levelId===selected))course.value=selected!;
  const initial=course.value===selected?Number(query.get('post')):0;
  course.focus();
  course.onchange=()=>void read();
  post.onchange=details;
  test.onclick=()=>{
    const c=rows[post.selectedIndex];
    if(!c)return;
    const q=new URL(reviewPath(c,'range'),document.baseURI).searchParams;
    q.set('course',course.value);
    q.set('post',post.value);
    load(q);
  };
  void read(initial);
}
