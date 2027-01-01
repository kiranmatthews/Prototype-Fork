import { puzzleControls } from './puzzle-controls.mjs';

/** Both routes start at the temple. Only the all-box run opens the hatches. */
export function* runSkyBridgeBonus(r, { direct=false }={}) {
  const c=puzzleControls(r), {p,l}=r, deaths=p.totalDeaths;
  const named=name=>l.crates.filter(b=>r.source.components[b.mesh.userData.editorIdx]?.nm===name);
  function* harvest(name) {
    for(const box of named(name)) if(box.alive) yield* c.hit(box,name);
  }
  function* slam(x) {
    yield* c.charge();
    yield* c.tick({jumpReleased:true});
    yield* c.until(()=>p.vVel<.6,{}, {label:'Jump over the hatch',limit:60});
    yield* c.tick({grabHeld:true});
    yield* c.until(()=>p.vVel>14,{}, {label:'Slam through the straps onto the net',limit:85});
    c.check(Math.abs(p.pos.x-x)<.5,'Missed the centre of the net');
  }
  yield* c.stepFor(20);
  c.check(p.grounded,'Unsupported arrival');
  yield* harvest('Temple offering');
  yield* harvest('Temple offering cap');
  yield* c.walk([-8,0,0],'Practice approach');
  yield* c.hop([-5,1.152,0],'Stand on the practice hatch');
  if(!direct){
    yield* slam(-5);
    yield* c.until(()=>named('Hanging pair').every(b=>!b.alive),()=>({spinHeld:p.pos.y>7.5,jumpHeld:true}),{label:'Collect both hanging boxes',limit:160});
    yield* c.until(()=>p.grounded,()=>c.steer([-2,0,0]),{label:'Leave the practice net',limit:120});
  }else yield* c.hop([-2,0,0],'Leave the first hatch shut');
  yield* c.walk([.5,0,0],'First cloud lip');
  yield* c.hop([4.8,.7,0],'Lower stair');
  yield* c.walk([9,.7,0],'Second cloud lip');
  yield* c.hop([13.3,1.4,0],'Middle stair');
  const [middle,upper]=named('Stair supplies');
  yield* c.hit(middle,'Collect the middle stair box');
  yield* c.walk([19.5,1.4,0],'Third cloud lip');
  yield* c.hop([23.7,2.1,0],'Upper stair');
  yield* c.hit(upper,'Collect the upper stair box');
  yield* c.walk([27.4,2.1,0],'Leave the cloud stair');
  yield* c.hop([31.8,3.15,0],'Bell tower arrival');
  yield* c.walk([33,3.15,0],'Read the perch outlines');
  yield* c.hop([37,4.302,0],'Keep the crossing intact');
  yield* c.hop([41,3.15,0],'Reach the far switch');
  const key=c.crateNamed('Lock keeper’s switch'), bell=c.crateNamed('Cloud bell');
  if(!direct){
    yield* c.hit(key,'Reveal the bell perch');
    c.check(named('Bell perch').every(b=>!b.pending)&&named('Striped pier').every(b=>b.pending),'Independent switches');
    yield* c.hop([37,4.302,0],'Return to the hatch');
    yield* slam(37);
    // Move left as the net carries the player past the perch.
    const catchPoint=[bell.mesh.position.x,named('Bell perch')[0].box.max.y,0];
    yield* c.until(()=>p.pos.y>catchPoint[1]-1.45,{}, {label:'Ride the net up the fruit column',limit:90});
    yield* c.until(()=>p.vVel<.6,{moveX:-1},{label:'Turn toward the bell perch',limit:35});
    yield* c.tick({jumpHeld:true,moveX:-1});
    yield* c.tick({jumpReleased:true,moveX:-1});
    yield* c.until(()=>p.grounded,()=>c.steer(catchPoint),{label:'Land on the bell perch',limit:75});
    c.check(Math.abs(p.pos.y-catchPoint[1])<.1,'Missed the bell perch');
    yield* c.walk(catchPoint,'Line up under the bell');
    // Reproduce the two short presses in the missed headbutt. No spin.
    yield* c.charge(8);
    yield* c.tick({jumpReleased:true});
    yield* c.stepFor(5);
    yield* c.charge(7);
    yield* c.tick({jumpReleased:true});
    yield* c.until(()=>bell.bangUsed,{}, {label:'Headbutt the bell',limit:40});
    c.check(!p.spinning&&p.vVel<0,'Expected a headbutt');
    yield* c.until(()=>p.grounded,{}, {label:'Land back on the perch',limit:75});
    c.check(Math.abs(p.pos.y-catchPoint[1])<.1,'Missed the perch on the way down');
    yield* c.hop([41,3.15,0],'Land on the far bank');
  }
  yield* c.hop([44.4,3.15,0],'Clear the keeper’s switch');
  if(direct)c.check(!key.bangUsed&&!bell.bangUsed,'Both switches still closed');
  yield* c.hop([49.4,4.725,0],'Follow the bell stair');
  yield* c.walk([52,4.725,0],'Leave the bell stair');
  yield* c.hop([56.5,6.3,0],'Reach the locker bridge');
  if(!direct){
    const [left]=named('Pier arrow');
    const crown=c.crateNamed('Crown life');
    function* sweep(pier,moveX) {
      yield* c.walk([pier.mesh.position.x-moveX*1.6,p.pos.y,0],'Approach the striped pier');
      yield* c.charge();yield* c.tick({jumpReleased:true});
      yield* c.until(()=>p.vVel>18,()=>({...c.steer(pier.mesh.position.toArray()),jumpHeld:true}),{label:'Hold Jump on the pier arrow',limit:120});
      yield* c.until(()=>p.vVel<.65,{moveX},{label:'Carry toward the hanging lockers',limit:80});
      yield* c.tick({moveX,jumpHeld:true});
      yield* c.tick({moveX,jumpReleased:true});
      yield* c.until(()=>p.grounded,()=>({...c.steer(crown.mesh.position.toArray()),spinHeld:p.pos.y>pier.box.max.y+4}),{label:'Spin through the crown',limit:160});
    }
    yield* sweep(left,1);
    c.check(!crown.alive&&named('Crown wing').every(b=>!b.alive),'Collect all three lockers before dismantling the piers');
    yield* harvest('Striped pier');
    yield* harvest('Pier arrow');
    yield* c.clearAll('Open every Cloudtop locker');
  }
  yield* c.walk([76,6.3,0],'Take the timber bridge to the far lip');
  yield* c.hop([80.5,2.625,0],'Descend onto the last cloud');
  yield* c.walk([84,2.625,0],'Last cloud lip');
  yield* c.hop([88.5,-1.05,0],'Touch down at the moss temple');
  if(direct)yield* c.until(()=>p.state==='finished',{moveX:1},{label:'Partial return',limit:180});
  else yield* c.finish('Collect the gem and take the return gate');
  c.check(p.totalDeaths===deaths,'Unexpected retry');
  return {id:r.id,state:p.state,gemEarned:p.gemEarned,totalCrates:l.totalCrates,cratesBroken:p.cratesBroken,deaths:p.totalDeaths-deaths};
}
