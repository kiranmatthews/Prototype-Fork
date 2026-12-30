// Short probes for the places where two ways through come back together.
// Run by name through approaches.mjs. All contacts are made by the player.
import assert from 'node:assert/strict';
import { grotto, port, portPoint, stern, survey } from './chart.mjs';
import { keyboardPilot, pilot, downhillKeys } from './pilot.mjs';

function position(plan, s, u, y) {
  const [x,z] = plan.world(s,u);
  return [x,y,z];
}

// Hold only Up. The controller sees three presses from the painted
// bands, a second tap over the blowhole and a spin at each encounter.
// Test lateral tolerance without reading or correcting the heading.
export function beach({ reset, tick, p, l, dt }) {
  const bands = [21, 37.4, 62.6];
  const targets = [6, 30.6, 48, 53, 75.5, 104];
  const run = (u, early, hold, finish = 'bell') => {
    const route = [u, early, hold, finish].join(' ');
    const landings = [];
    let release = -1, second = -1, spinEnd = -1, lip = 0, target = 0;
    reset(portPoint(0, u, .12));
    for (let n = 0; n < 5; n++) tick({});
    for (let n = 0; n < 900; n++) {
      const { s } = survey(port, p.pos);
      if (p.state === 'dead' || p.pos.y < -1.4 || p.state === 'hang' || p.isBailing || s > 104.8) break;
      if (lip < bands.length && s >= bands[lip] - early - hold * 9 * dt) {
        release = n + hold;
        lip++;
        if (lip === 3 && finish === 'bell') second = release + 22;
      }
      if (target < targets.length && s >= targets[target] - 2.25) {
        spinEnd = n + 6;
        target++;
      }
      const grounded = p.grounded;
      tick({ y: 1, jump: n < release || (second >= 0 && n >= second && n < second + 3), spin: n < spinEnd });
      assert(!p.freeSkate, 'unexpected mount ' + route);
      if (!grounded && p.grounded) landings.push(survey(port, p.pos).s);
    }
    const end = survey(port, p.pos).s;
    console.log(route, 'touchdowns', landings.map(s => s.toFixed(2)).join(' '), 'end', end.toFixed(2));
    if (finish === 'channel') {
      assert(end > 21 && end < 26 && !landings.length, 'short tap cleared the first channel too early');
      return;
    }
    assert(landings[0] >= 25.12 && landings[0] < 37.4 && landings[1] >= 41.28 && landings[1] < 62.6, route);
    if (finish === 'blowhole') assert(end > 62.6 && end < 69.75 && landings.length === 2, 'single cleared the blowhole');
    else assert(landings[2] >= 69.75 && end > 104.8 && l.activeCheckpoint && p.grounded, route);
  };
  for (const u of [-.78, 0, .78]) {
    run(u, .32, 4);
    run(u, .65, 8);
    run(u, 1.05, 4);
    run(u, 1.37, 4, 'channel'); // too early for a short tap
    run(u, 1.37, 13); // a longer hold earns the earlier takeoff
  }
  run(0, .32, 13, 'blowhole'); // leave out the second jump
}

// The approach must show the threat before the trigger, at rest and
// without a collider. Cross the pad on foot, brake in the straight,
// then take the three shoulders at speed. Vary the line into the boost.
export function bore({reset,tick,p,l}) {
  const stone = l.setPieces.stones[0];
  const at = () => survey(grotto,p.pos);
  const perch=stone.stone.mesh.position.clone();
  for (const keys of [false,true]) {
    for (const choice of ['walk','brake',-1.6,0,1.6]) {
      const riding=typeof choice === 'number';
      reset(position(grotto,114,riding?choice:0,10.09));
      const press=keys?keyboardPilot():pilot();
      let closest=Infinity, released=0, full=0, min=Infinity, max=0, edge=0;
      for (let n=0; n<1120 && at().s<378 && p.state!=='dead'; n++) {
        const {s,u}=at();
        if(s<137){
          assert.equal(stone.phase,'ready');
          assert(stone.stone.mesh.visible && stone.stone.mesh.position.distanceTo(perch)<.01,'a visible perch');
        }
        if(s>=144 && choice==='brake') tick({grab:true,jump:true});
        else if(choice==='walk') tick({y:-1});
        else tick(press(p,l));
        if(choice==='walk') assert(!p.freeSkate,'pad mounted the runner');
        if(stone.phase==='rolling'){
          released ||= s;
          closest=Math.min(closest,p.pos.distanceTo(stone.stone.mesh.position));
        }
        if(riding && s>=153 && s<364){
          assert(p.freeSkate && p.grounded && !p.isBailing,'lost the line at '+s+' from '+choice);
          min=Math.min(min,p.speed);
          max=Math.max(max,p.speed);
          edge=Math.max(edge,Math.abs(u));
          full++;
        }
      }
      const label=(keys?'Keys ':'Stick ')+choice;
      console.log(label,'release',released.toFixed(2),'closest',closest.toFixed(2),'speed',(full?min:0).toFixed(1),max.toFixed(1),'offset',edge.toFixed(2),'exit',at().s.toFixed(1),p.state);
      assert(released>137 && released<150 && closest<22,label);
      if (!riding) {
        assert(p.state==='dead' && at().s<192 && closest<7,'the stone missed '+label);
      } else {
        assert(at().s>=378 && full>460 && closest>7 && edge<7.7 && min>20 && stone.phase==='done',label);
      }
    }
  }
}

// Try the chute without steering feedback. A turn started a few
// frames early or late should still give a full-speed line to the sand.
export function carve({reset,tick,p,l}) {
  const at=()=>survey(grotto,p.pos);
  let made = 0;
  const passes = [0,-1,1,-2,2,-3,3].map(delay => ({delay, change:-1}));
  // Moving the entire sequence leaves the duration of every hold intact.
  // Also move each individual key down or up by four ticks at speed.
  for (let change = 0; change < 6; change++)
    for (const delay of [-1.55, 1.55]) passes.push({delay, change});
  for (const {delay, change} of passes) {
    const label = (change === -1 ? 'all' : 'input ' + (change+1)) + ' ' + delay + ' m';
    reset(position(grotto,114,0,10.09));
    const press=keyboardPilot();
    let minimum=Infinity,edge=0;
    const offsets=[];
    for(let n=0; n<1080 && p.state!=='dead' && !p.isBailing; n++) {
      const {s,u}=at();
      if(s>=378)break;
      if(s>=158 && s<364){
        edge=Math.max(edge,Math.abs(u));
        minimum=Math.min(minimum,p.speed);
      }
      if(s>=[182,249,299,360][offsets.length]) offsets.push(+u.toFixed(2));
      if(s<158) tick(press(p,l));
      else {
        const [x,y]=downhillKeys(s, delay, change);
        tick({x,y,jump:true});
      }
    }
    const {s,u}=at();
    console.log('Timed holds',label,offsets,'min',minimum.toFixed(1),'widest',edge.toFixed(2),'exit',s.toFixed(1),u.toFixed(1),p.state);
    assert(s>=378 && minimum>21 && edge<7.7 && p.state==='ride','skating exit at '+label);
    // Let go of Down at the end of the last band. Hold Right all
    // the way to the red stripe. A late carve still has to meet the net.
    for(let n=0; n<204 && !p.ladderGrip && p.state!=='dead' && !p.isBailing; n++)
      tick({x:1,jump:at().s<390.1});
    if (p.ladderGrip?.board && p.heldLadder.rigging) made++;
    else console.log('Missed the fore shrouds',label,p.pos.toArray());
  }
  assert.equal(made, passes.length, 'carves at speed through the net catch');
}

// Run from the bell at the pool, jump the channel and climb the real
// angled net. Test Up, diagonals, screen Right, a part-deflected stick
// and a direction that arrives just after letting go of the jump.
export function lookout({reset,tick,p,l}) {
  const net = l.ladders.find(a => a.rigging);
  const top = net.anchor.y;
  const releases = [
    [2.27,12,1],[1.83,13,1],[2.02,9,1],[1.21,9,1],[1.75,6,0],[1.83,13,-1],
    [1.77,32,1,0],[1.71,27,1,0],[1.97,8,1,0],[1.83,13,.74,.12],
    [1.77,24,1,0,1],[1.77,24,1,0,4],[1.42,10,1,0,-3],
  ];
  for (const board of [false,true]) {
    let landed = 0, nearest = Infinity;
    for (const [depth,hold,x,y=1,late=0] of releases) {
      for (const u of [-1.3,0,1.3]) {
        reset(position(grotto,379,u,3.28));
        let caught = false, charge = 0, crossed = false;
        const tag = JSON.stringify({board,depth,hold,x,y,late,u});
        for (let i=0; i<480; i++) {
          const s = survey(grotto,p.pos).s;
          if (!caught && p.ladderGrip) {
            assert.equal(p.heldLadder,net,tag);
            assert.equal(p.ladderGrip.board,board,tag);
            caught = true;
          }
          if (!caught) tick({x:1, jump:(board || s>=389.48) && s<390.33});
          else if (!charge && (p.ladderGrip?.mount < 1 || p.pos.y < top-depth-.01)) tick({y:1});
          else {
            const jump = ++charge<=hold;
            const neutral = late>0 ? charge<=hold+late : late<0 && charge>hold+late;
            tick(neutral ? {jump} : {x,y,jump});
          }
          assert(!p.isBailing && p.state!=='dead' && p.state!=='hang',tag);
          if (charge<=hold) continue;
          const along = p.pos.clone().sub(net.anchor).dot(net.out);
          if (along < 0 && !crossed) {
            assert(p.pos.y>top+.14,'clipped yard '+tag);
            crossed = true;
          }
          if (p.grounded) {
            assert(crossed && along<-.32 && Math.abs(top-p.pos.y)<.02 && p.freeSkate===board,'wrong landing '+tag);
            nearest=Math.min(nearest,-along);
            landed++;
            break;
          }
        }
        assert(crossed && p.grounded,'missed web or landing '+tag+' '+p.state+' '+p.pos.toArray());
      }
    }
    console.log(board?'Mounted':'On foot',landed,'jumps over the yard, nearest landing',nearest.toFixed(2),'m');
    assert.equal(landed,releases.length*3);

    // The low hold is deliberately beyond the reach of a full jump.
    // Right arrives a tick after the first release, then centres three
    // ticks before the second. Regrip higher and take the same board over.
    reset(position(grotto,379,0,3.28));
    for(let i=0;i<230 && !p.ladderGrip;i++){
      const s=survey(grotto,p.pos).s;
      tick({x:1,jump:(board || s>=389.48) && s<390.33});
    }
    assert.equal(p.heldLadder,net);
    for(let i=0;i<20;i++)tick({});
    for(let i=0;i<100 && Math.abs(top-p.pos.y-2.95)>.04;i++)tick({y:Math.sign(top-p.pos.y-2.95)});
    const low=p.pos.y;
    assert(Math.abs(top-low-2.95)<.05);
    for(let i=0;i<34;i++)tick({jump:true});
    tick({});
    for(let i=0;i<60 && !p.ladderGrip;i++){
      tick({x:1});
      assert(p.pos.clone().sub(net.anchor).dot(net.out)>0 && p.pos.y<top,'went through the web');
    }
    assert(p.heldLadder===net && p.ladderGrip.board===board && p.pos.y>low+net.pitch,'higher hold');
    for(let i=0;i<8;i++)tick({x:1});
    for(let i=0;i<10;i++)tick({x:i<7?1:0,jump:true});
    tick({});
    for(let i=0;i<55 && !p.grounded;i++)tick({});
    assert(p.grounded && p.freeSkate===board && p.pos.clone().sub(net.anchor).dot(net.out)<-.32,'second release');
  }
}

// The three entries share the same catchment. Take a running start below
// the lip and hold Forward until the whole character is on the bowsprit.
export function breach({ reset, tick, p, l }) {
  const paths = new Map();
  for (const time of [.34,2.1]) for (let col=-8; col<=8; col++) {
    reset([col*.7,6.47,-534.15],time,false);
    const frames = new Set();
    for(let i=0; i<720 && p.pos.z>-544.4; i++) {
      tick({ y:1 });
      if (p.ladderGrip) frames.add(l.ladders.indexOf(p.ladderGrip.ladder));
      if (p.state==='dead') break;
    }
    const route = Array.from(frames).join('/');
    assert(p.pos.z<=-544.4 && p.grounded && p.pos.y>=12.49 && frames.size, 'column '+col+' at '+time+' '+p.pos.toArray()+' '+p.state+' '+route);
    paths.set(route, (paths.get(route)??0)+1);
  }
  console.log('Breach from 17 lanes at two phases',Array.from(paths));
  assert(paths.size >= 3,'need the long shrouds, the two webs and the pilot ladder');
}

export function tackles({ reset, tick, p, l }) {
  const count=20, period=2*Math.PI/1.93;
  const ticks=[], saves=[];
  for (let i=0; i<count; i++) {
    reset([55,9.06,-560.11],i*period/count,true);
    const press=pilot();
    const seen = new Set();
    let n=0;
    for (; n<810 && p.pos.x<85 && p.state!=='dead'; n++) {
      tick(press(p,l));
      if(p.ropeObj)seen.add(l.ropeSwings.indexOf(p.ropeObj));
    }
    assert(p.pos.x>=85 && !p.isBailing && p.grounded,'tackle crossing '+i);
    assert.deepEqual(Array.from(seen),[0,1],'tackle order '+i);
    ticks.push(n);
  }
  for(const x of [63,67,71,74]){
    reset([x,5.24,-560.2],.82,true);
    const press=pilot();
    let net=false, floor=false;
    for (let n=0; n<690 && p.pos.x<84; n++) {
      tick(press(p,l));
      floor ||= p.grounded && p.pos.y<5;
      net ||= !!p.ladderGrip;
    }
    assert(floor && net && p.pos.x>=84 && p.grounded,'missed the torn sail from '+x+' '+p.pos.toArray()+' on sail '+floor+' on net '+net);
    saves.push(x);
  }
  console.log('Both ropes in order',count,'starts, ticks',Math.min(...ticks),'to',Math.max(...ticks),'rescues',saves);
}

const realSeconds = ticks => Math.round(ticks/6)/10;

// Start at a different point in the moving ladder's stroke each time.
// A catch on an automatic grind edge cannot stand in for the high line.
export function gaff({ reset, tick, p, l }) {
  const runs = [];
  for(let i=0; i<12; i++) {
    reset(position(stern,106,0,16.53),i*(2*Math.PI/1.63)/12,false);
    const press=pilot({ rails:true, early:[.72,1.1,1.55][i%3], ollie:[-1.3,0,1.45][i%3] });
    const seen=new Set(), contacts=[];
    let n=0, s=0;
    for (; n<970 && s<193 && p.state!=='dead' && !p.isBailing; n++) {
      const before=p.state;
      tick(press(p,l));
      if(p.ladderGrip)seen.add(l.ladders.indexOf(p.ladderGrip.ladder));
      s=survey(stern,p.pos).s;
      if(p.state==='grind' && before!=='grind')contacts.push(s);
    }
    assert.equal(seen.size,3,'gaff, pilot ladder, starboard shroud at '+i);
    assert(contacts.length===2 && contacts[0]<145 && contacts[1]>165 && contacts[1]<178, 'two catches on the stay at '+i);
    assert(s>=193 && p.grounded && p.freeSkate && !p.isBailing,'rejoin above the stern at '+i);
    runs.push(realSeconds(n));
  }
  console.log('All three climbs and both grinds',runs.length,'starts, seconds',Math.min(...runs),'to',Math.max(...runs));

  // An early press takes the rim instead of the stay. Both sets of red
  // bindings should lead to a running landing before the first ridge.
  for (const rim of [false,true]) {
    for (let i=0; i<6; i++) {
      reset(position(stern,106,0,16.53),i*(2*Math.PI/1.63)/6,false);
      const cut = [136.55,137.73,138.93][i%3];
      const press=pilot({rails:true,crossover:true,cut});
      let s=0, launch=0, landing=0, transfers=0;
      for (let n=0; n<940 && s<193; n++) {
        const q=press(p,l);
        if (rim && s>133.5 && s<136) q.grind=true;
        const before=p.state, count=p.spineTransferDiagnostics.number;
        tick(q);
        const here=survey(stern,p.pos);
        if (landing && !transfers) assert(here.s>=s-.05,'reversed into the near wall at '+s);
        s=here.s;
        if (before==='grind' && p.state==='air') {
          launch=s;
          assert.equal(here.u>4,rim,'wrong line at release');
        }
        if (launch && !landing && p.grounded) landing=s;
        if (p.spineTransferDiagnostics.number>count) transfers++;
        assert(!p.isBailing && p.state!=='dead','missed the powder barge');
      }
      assert(launch>137 && launch<141 && landing>148 && landing<154.5,`barge from ${rim?'rim':'stay'} at ${launch} landed at ${landing}`);
      assert(transfers===2 && p.freeSkate && p.grounded && s>=193,'missed the two transfers');
    }
  }
  console.log('12 crossovers from the rim and the stay into both transfers');
}


// Once with each lip ignored. Keep holding the direction through the
// return swing and ask again in the next hang. No reset at the crest.
export function spines({ reset, tick, p, l }) {
  for(const across of [true,false]) {
    const total=across?3:2, times=[];
    for (const skip of [-1, ...Array.from({length:total},(_,i)=>i)]) {
      for(const crest of skip<0 ? [4,10,20,30,38] : [12]) {
        reset(across?[162.92,7.61,-560.14]:position(stern,139,-1.52,22.12),0,across);
        const press=pilot({ crest });
        const progress=()=>across?p.pos.x:survey(stern,p.pos).s;
        const ends=across?[179.6,194.45,206.95]:[157.3,172.29];
        let n=0, last=0, suppressed=false;
        const contacts=[];
        for(; n<1610 && progress()<(across?216.5:182) && !p.isBailing && p.state!=='dead'; n++){
          const q=press(p,l), s=progress(), prev=p.spineTransferDiagnostics.number;
          if(skip>=0 && p.vertAir && Math.abs(s-ends[skip])<.49 && (!suppressed||n-last===1)){
            q.jump=false; suppressed=true; last=n;
          }
          tick(q);
          if(p.spineTransferDiagnostics.number!==prev) contacts.push(progress());
        }
        const label=[across?'across':'ahead',skip,crest,contacts.join(','),progress()].join(' ');
        assert(skip<0 || suppressed,label);
        assert.equal(contacts.length,total,label);
        assert(contacts.every((s,i)=>Math.abs(s-ends[i])<.55),label);
        assert(progress()>=(across?216.5:182) && p.grounded && p.freeSkate && !p.isBailing,label);
        times.push(realSeconds(n));
      }
    }
    console.log(total,'linked spines, crossing times in seconds including a missed hang',times);
  }
}

// A direct transfer into the backstay at the top of the third air, and
// a catch of the jib from the ground in case the high branch was missed.
export function jib({ reset, tick, p, l }) {
  for(const rideOut of [false,true]){
    let tests=0;
    const departures=[], landings=[];
    for(const catchTick of rideOut ? [25] : [17,27,43,52]) {
      for(const launch of rideOut ? [227.68,228.5,229.32] : [218.1,219.68,221.4]) {
        reset([162.92,7.61,-560.14],tests*.48,true);
        const press=pilot({ rails:true,rideOut,launch,catchTick });
        const catches=[];
        let transfers=0, landing=false, rebound=false;
        for(let n=0; n<1460 && p.pos.x<295 && !p.isBailing && p.state!=='dead'; n++){
          const s=p.pos.x, state=p.state, m=p.spineTransferDiagnostics.number;
          tick(press(p,l));
          if(m!==p.spineTransferDiagnostics.number) transfers++;
          if(state!=='grind' && p.state==='grind') catches.push(p.pos.x);
          if(state==='grind' && p.state==='air' && s<225) departures.push(s);
          if(s>269 && p.grounded && !landing) { landing=true; landings.push(p.pos.x); }
          if(landing && !p.grounded && s<281.45) rebound=true;
        }
        const label=[rideOut,catchTick,launch,p.state,p.pos.x].join(' ');
        assert.equal(transfers,3,label);
        assert(catches.length===(rideOut?1:2) && (rideOut||Math.abs(catches[0]-207)<.7) && Math.abs(catches.at(-1)-231)<5,label);
        assert(landing && !rebound && !p.isBailing && p.pos.x>=295 && p.grounded,label);
        tests++;
      }
    }
    const range=a=>[Math.min(...a).toFixed(2),Math.max(...a).toFixed(2)];
    console.log(rideOut?'Deck':'Backstay',tests,'runs',rideOut?'':range(departures),'landings',range(landings));
  }
}


// The rope oscillates at 1.65 rad/s while the pulley runs at 1.43.
// Sample both sides of the stroke. A high jump can clear the net.
export function sounding({ reset, tick, p, l }) {
  // This relative phase of the pulley and swing brought a double jump
  // down 4 cm short of the rock, already past the last catch on the web.
  // Carry the run through the high timber and onto the path at full speed.
  reset(undefined, 242.45);
  const runUp = pilot({rigging:true, rails:true, crystal:true});
  let timber = false;
  for (let n = 0; n < 1500 && survey(port,p.pos).s < 172; n++) {
    tick(n < 5 ? {} : runUp(p,l));
    const s = survey(port,p.pos).s;
    timber ||= s >= 166.67 && s < 167.25 && p.grounded && Math.abs(p.pos.y-6.05) < .01;
    assert(p.state !== 'dead' && !p.isBailing, 'fell behind the weigh net');
  }
  assert(timber && p.grounded && survey(port,p.pos).s >= 172, 'run across the top timber');

  let nets = 0;
  for (let i=0; i<22; i++) {
    const press = pilot({rigging:true, rails:true});
    reset(portPoint(143,1.33,1.35),i*.286);
    let swung = false, onNet = false;
    for (let j=0; j<500 && survey(port,p.pos).s<172; j++) {
      tick(press(p,l));
      swung ||= p.state==='rope';
      onNet ||= !!p.ladderGrip;
      assert(p.state!=='dead' && !p.isBailing,'fell off the sounding line '+i);
    }
    assert(swung && survey(port,p.pos).s>=172 && p.grounded && Math.abs(p.pos.y-6.05)<.05,'missed high walk '+i);
    if (onNet) nets++;
  }
  assert(nets>0 && nets<22,'check both exits over the net');
  console.log('Sounding line to high walk',nets,'up the web',22-nets,'over the top');

  // A player arriving on the left can clear the weight in one jump,
  // run off its lid and take the same swing. Check the two distinct
  // landings, including room to charge a new jump before the rope.
  const lane = -2.62;
  for (const hold of [4, 7, 10]) {
    for (const mark of [134.99, 135.29, 135.59, 135.89, 136.19]) {
      const press = pilot({rigging:true, rails:true});
      reset(portPoint(134.61,lane,1.38));
      let start = Infinity, cap = 0, run = 0, swung = false;
      for (let i=0; i<500; i++) {
        const {s,u} = survey(port,p.pos);
        if (s >= 172) break;
        if (s >= mark) start = Math.min(start,i);
        if (p.grounded && Math.abs(p.pos.y-3.19)<.04 && s<143) cap++;
        if (cap && p.grounded && Math.abs(p.pos.y-1.32)<.04 && s>142.4) run++;
        const x = Math.max(-.42,Math.min(.42,(lane-u)/2));
        tick(s>=140 ? press(p,l) : {x, y:Math.sqrt(1-x*x), jump:i>=start && i<start+hold});
        swung ||= !!p.ropeObj;
        assert(p.state!=='dead' && !p.isBailing,'missed the weight');
      }
      assert(cap>=12 && run>=30 && swung && survey(port,p.pos).s>=172 && p.grounded,
        'missed the step or its exit with hold '+hold+' at '+mark);
    }
  }
  console.log('15 weight jumps and running catches');
}

// Ride the lift, reverse across both yards, then turn again on the
// bell rope. Sample successive lift cycles to vary the two rope angles.
export function crown({reset,tick,p,l}) {
  for (let i=0; i<6; i++) {
    const press = pilot({boxes:true,crystal:true,early:[.33,1.1,1.65][i%3]});
    p.setCampaignRelics({crystal:false,gem:false,combo:false});
    reset([298.5,6.52,-560.06],i*3.4,true);
    assert(!p.hasCrystal && !l.crystalPickup.collected,'start below an uncollected crystal');
    const ropes = new Set();
    let stood = false;
    for (let j=0; j<1800 && p.pos.x<327; j++) {
      tick(press(p,l));
      if (p.state==='rope') ropes.add(p.ropeObj);
      stood ||= p.grounded && p.pos.y>28.6;
      assert(p.state!=='dead' && !p.isBailing,'fell off the yards '+i);
    }
    assert(ropes.size===2 && stood && l.crystalPickup.collected,`climb ${i}, ${ropes.size} ropes, nest ${stood}, crystal ${l.crystalPickup.collected}, end ${p.pos.toArray()}`);
    assert(p.grounded && p.pos.x>=327 && Math.abs(p.pos.y-18.4)<.05,'missed the deck '+i);
  }
  console.log('Bell rope to storm pennant, six climbs and returns');
}

// Follow the pickups both ways and run straight across the shallows.
// A cut from the water up to the highest part can catch the ledge.
export function spring({data,reset,tick,p}) {
  const path=data.components.filter(c=>c.nm==='Round the spring').map(c=>[c.p[0],c.p[2]]);
  assert.equal(path.length,10);
  const walk=(name,from,way,climb=false)=>{
    reset([from,6.65,-266]);
    for(let i=0;i<6;i++)tick({});
    let low=7, high=0, steps=0;
    for(const [x,z] of way) {
      for(;;){
        const right=x-p.pos.x, up=p.pos.z-z, d=Math.hypot(right,up);
        if(d<.72)break;
        tick({x:right/d,y:up/d});
        assert(++steps<500 && !p.isBailing && p.state!=='dead',name+' at '+p.pos.toArray());
        assert(climb||p.grounded,name+' lost the floor at '+p.pos.toArray());
        high=Math.max(high,p.pos.y);
        low=Math.min(low,p.pos.y);
      }
    }
    assert(p.grounded && low>6.4,name);
    console.log(name,steps,'steps, height',low.toFixed(2),'to',high.toFixed(2),'fruit',p.fruit);
    return {low,high,fruit:p.fruit};
  };
  const up=walk('High bank',-50,[...path,[-21,-271],[-16,-269]]);
  assert(up.high>8 && up.fruit>=13);
  const back=walk('Returning',-22,[...path].reverse().concat([[-48,-266]]));
  assert(back.high>8 && back.fruit>=13);
  const cut=walk('Wading',-50,[[-44,-271],[-38,-275],[-33,-275],[-28,-271],[-23,-266]]);
  assert(cut.low<6.45 && cut.high<6.62);
  const out=walk('Climb out',-50,[[-48,-271],[-38,-275],[-37,-281]],true);
  assert(out.low<6.45 && out.high>8);
  for (const board of [false,true]) {
    reset([-37,8.09,-280.5]);
    for(let i=0;i<105;i++){
      tick({y:1,jump:board});
      assert(p.pos.z>-284.3 && p.pos.y>7.9 && !p.isBailing,'through the back of the spring');
    }
    assert.equal(p.freeSkate,board);
    assert(p.pos.z<-282.5 && p.grounded,'must reach the spray');
  }
}
