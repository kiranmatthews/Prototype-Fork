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
    yield* c.until(()=>p.vVel>14,{}, {label:'Slam through the straps onto steel',limit:85});
    c.check(Math.abs(p.pos.x-x)<.5,'Missed the centre spring');
  }
  yield* c.stepFor(20);
  c.check(p.grounded,'Unsupported arrival');
  yield* harvest('Temple offering');
  yield* harvest('Temple offering cap');
  yield* c.walk([4,0,0],'Practice approach');
  yield* c.hop([7,1.152,0],'Stand on the practice hatch');
  if(!direct){
    yield* slam(7);
    yield* c.until(()=>named('Hanging pair').every(b=>!b.alive),()=>({spinHeld:p.pos.y>3.9,jumpHeld:true}),{label:'Collect both hanging boxes',limit:160});
    yield* c.until(()=>p.grounded,()=>c.steer([10,0,0]),{label:'Leave the springs',limit:120});
  }else yield* c.hop([10,0,0],'Leave the first hatch shut');
  yield* c.walk([12,0,0],'First cloud lip');
  yield* c.hop([16.3,1.05,0],'Lower stair');
  yield* c.walk([19.5,1.05,0],'Second cloud lip');
  yield* c.hop([23.7,2.1,0],'Upper stair');
  yield* harvest('Stair supplies');
  yield* c.walk([27.4,2.1,0],'Leave the cloud stair');
  yield* c.hop([31.8,3.15,0],'Bell tower arrival');
  yield* c.walk([33,3.15,0],'Read the empty spring bed');
  yield* c.hop([37,4.302,0],'Keep the crossing intact');
  yield* c.hop([41,3.15,0],'Reach the far switch');
  const key=c.crateNamed('Lock keeper’s switch'), bell=c.crateNamed('Cloud bell');
  if(!direct){
    yield* c.hit(key,'Arm the spring bed behind the player');
    c.check(named('Hidden spring').every(b=>!b.pending)&&named('Striped pier').every(b=>b.pending),'Independent switches');
    yield* c.hop([37,4.302,0],'Return to the hatch');
    yield* slam(37);
    yield* c.until(()=>p.vVel>18,{jumpHeld:true},{label:'Hold jump on the next rebound',limit:90});
    yield* c.until(()=>p.vVel<.6,{}, {label:'Held spring apex',limit:90});
    yield* c.tick({jumpHeld:true});
    yield* c.tick({jumpReleased:true});
    yield* c.until(()=>bell.bangUsed,{spinHeld:true},{label:'Ring the high bell',limit:65});
    yield* c.until(()=>p.grounded,()=>c.steer([41,3.15,0]),{label:'Land on the far bank',limit:180});
    yield* c.hop([44.4,3.15,0],'Clear the spent switch');
    const [left,right]=named('Striped pier');
    // Exercise both launch points. The far pier gives a second chance
    // if a head hit cuts the first spin short.
    function* sweep(pier,moveX) {
      const toward={moveX};
      yield* c.charge();yield* c.tick({jumpReleased:true});
      yield* c.until(()=>pier.hitsRemaining<5,()=>c.steer(pier.mesh.position.toArray()),{label:'Use the striped pier',limit:120});
      yield* c.until(()=>p.vVel<.65,toward,{label:'Carry toward the hanging lockers',limit:80});
      yield* c.tick({moveX,jumpHeld:true});
      yield* c.tick({moveX,jumpReleased:true});
      yield* c.until(()=>p.grounded,()=>({...c.steer([52,3.15,0]),spinHeld:p.pos.y>8.8}),{label:'Spin through the crown',limit:160});
    }
    yield* sweep(left,1);
    yield* c.walk([56.4,3.15,0],'Approach the other pier from below');
    yield* sweep(right,-1);
    c.check(left.alive&&right.alive&&!c.crateNamed('Crown life').alive,'Life before dismantling the piers');
    yield* harvest('Locker foot');
    yield* harvest('Striped pier');
    yield* c.clearAll('Open every Cloudtop locker');
  }else{
    yield* c.hop([45,3.15,0],'Skip the lock');
    c.check(!key.bangUsed&&!bell.bangUsed,'Both switches still closed');
  }
  yield* c.walk([62,3.15,0],'Take the timber bridge to the far lip');
  yield* c.hop([66.5,1.05,0],'Descend onto the last cloud');
  yield* c.walk([70,1.05,0],'Last cloud lip');
  yield* c.hop([74.5,-1.05,0],'Touch down at the moss temple');
  if(direct)yield* c.until(()=>p.state==='finished',{moveX:1},{label:'Partial return',limit:180});
  else yield* c.finish('Collect the gem and take the return gate');
  c.check(p.totalDeaths===deaths,'Unexpected retry');
  return {id:r.id,state:p.state,gemEarned:p.gemEarned,totalCrates:l.totalCrates,cratesBroken:p.cratesBroken,deaths:p.totalDeaths-deaths};
}
