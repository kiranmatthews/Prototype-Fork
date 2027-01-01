// node tools/enemies/check-course-encounters.mjs
// Real courses, including overlapping floors, cover and the approach around a bend.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const start = { id:'start', name:'Start', data:{ v:1, name:'Start', spawn:[0,.1,3], killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[8,1,12]},{t:'gate',p:[0,0,-4]}] } };
const vitePlugins = [{ name:'course-encounters', config:()=>({
  cacheDir:'node_modules/.vite-course-encounters', publicDir:false,
  server:{hmr:false,ws:false}, optimizeDeps:{noDiscovery:true,include:[]},
}) }];

// The DOM stub returns the same empty 404 for hundreds of crate artworks.
const warn = console.warn;
let fallback = false;
console.warn = (...args)=>{
  const response = args[1]?.response;
  if (response?.url === '' && response.status === 404 && /^(Crate|Metal|Explosive) sculpt could not load/.test(args[0])) {
    if (!fallback) warn('Using the headless crate visuals.');
    fallback = true;
  } else warn(...args);
};

await withSkateRuntime(async ({server,scene,Level,player,CONST,THREE:T})=>{
  const {findLevel} = await server.ssrLoadModule('/src/level.ts');
  const {ENEMY_ROSTER} = await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {STRIKER} = await server.ssrLoadModule('/src/enemies/highPunch.ts');
  const dt = CONST.fixedStep;
  player.competitionMode = false;

  function floor(level,point) {
    const y = level.nearbyFloorY(point.x, point.z, point.y);
    assert.notEqual(y,null,'No floor at '+point.toArray());
    return y;
  }

  function clearance(a,b) {
    return Math.hypot(...['x','y','z'].map(k=>Math.max(0,a.min[k]-b.max[k],b.min[k]-a.max[k])));
  }

  function patrol(level,e,label) {
    level.time = 0;
    player.respawn(level,true);
    const {group,axis,homePosition:home,visual} = e;
    const sole = new T.Vector3(), hull = new T.Box3(), proxy = group.getObjectByName('Proxy');
    const ankleHeight = ENEMY_ROSTER[e.kind].size[1]*.06;
    const crates = level.crates.filter(c=>c.alive && !c.held && !c.pending && c.box.distanceToPoint(home)<6);
    if (e.kind === 'spiker') assert.ok(crates.some(c=>!c.tnt),'Lookout supplies must be present');
    let min = Infinity, max = -Infinity, meshGap = Infinity, bodyGap = Infinity, footError = 0;
    let turns = 0, direction = e.dir;
    // Check the reset and two laps. A different foot leads on the return,
    // and the skinned head can reach a crate even when the body clears it.
    for (let n=0; n*dt<30; n++) {
      const p = group.position;
      min = Math.min(min,p[axis]);
      max = Math.max(max,p[axis]);
      assert.ok(Math.abs(p.y-floor(level,p))<.001,label+' floating or buried at '+p.toArray());
      group.updateMatrixWorld(true);
      const planted = Object.keys(visual.planted).filter(name=>visual.planted[name]);
      assert.ok(planted.length,label+' lost ground contact on tick '+n);
      for (const name of planted) {
        sole.set(0,-ankleHeight,0).applyMatrix4(visual.joints[name].matrixWorld);
        footError = Math.max(footError,Math.abs(sole.y-floor(level,sole)));
      }
      if (crates.length) hull.setFromObject(proxy,true);
      for (const {box} of crates) {
        assert.ok(!box.intersectsBox(e.box) && !box.intersectsBox(hull),label+' inside a crate on tick '+n);
        meshGap = Math.min(meshGap,clearance(hull,box));
        bodyGap = Math.min(bodyGap,clearance(e.box,box));
      }
      if (direction!==e.dir) { direction=e.dir; turns++; }
      if (turns===4 && p[axis]>=home[axis]) break;
      level.time += dt;
      level.updateEnemies(dt);
    }
    assert.ok(turns===4 && Math.abs(min-e.x0)<1e-5 && Math.abs(max-e.x1)<1e-5,label+' missed a patrol endpoint');
    assert.ok(footError<.03,label+' planted sole error '+footError);
    const gaps = crates.length ? ', crate clearance '+meshGap.toFixed(3)+' m mesh, '+bodyGap.toFixed(3)+' m body' : '';
    console.log('PASS',label,'patrol, maximum sole error',footError.toFixed(3)+' m'+gaps);
  }

  function encounter(level,e,label,runup,side) {
    assert.ok(e,label);
    patrol(level,e,label);
    const striker = e.kind==='striker', home = e.homePosition;
    const lane = level.laneDirAt(home.x,home.y,home.z) ?? {x:0,z:-1};
    const forward = new T.Vector3(lane.x,0,lane.z).normalize();
    const right = new T.Vector3(-forward.z,0,forward.x);
    const remaining = ()=>home.dot(forward)-player.pos.dot(forward);
    function tick(controls) {
      const input = makeInput(controls);
      player.step(dt,input,level);
      level.update(dt);
      player.flushLevelCrateRewards(level);
      player.commitRenderStep(level);
      input.consumeEdges();
    }
    function run(action) {
      const test = label+' '+action;
      const position = home.clone().addScaledVector(forward,-runup);
      if (action==='pass') position.x += side;
      position.y = floor(level,position)+.1;
      level.time = 0;
      player.respawn(level,true,false,{position,heading:forward});
      for (let i=0;i<20;i++) tick();
      assert.ok(player.grounded && player.state==='ride' && e.alive,test+' unsupported start');
      let notice,lock,active,press;
      const at = n=>({n,d:player.pos.distanceTo(e.group.position)});
      for (let n=0;n*dt<3;n++) {
        // Only react to a visible, committed punch. The walkers instead
        // accept a spin as the player closes to the edge of their bodies.
        const elapsed = lock ? (n-lock.n)*dt : 0;
        const dodge = action==='dodge' && elapsed>.25 && elapsed<.56;
        if (action==='spin' && (striker ? elapsed>=.43 : remaining()<2.6)) press ??= n;
        if (action==='slide' && elapsed>=.4) press ??= n;
        const dir = forward.clone().addScaledVector(right,dodge ? Math.sign(side)*1.4 : 0).normalize();
        const basis = player.inputBasis(level);
        tick({
          moveX:dir.z*basis.x-dir.x*basis.z, moveY:dir.x*basis.x+dir.z*basis.z,
          spinPressed:action==='spin' && n===press, spinHeld:action==='spin' && press!=null && n-press<=4,
          grabPressed:action==='slide' && n===press, grabHeld:action==='slide' && press!=null && n-press<=12,
        });
        if (e.state==='notice') notice ??= at(n);
        if (e.mind.locked && e.signal?.visible) lock ??= at(n);
        if (e.mind.sweeping) active ??= n;
        if (action==='run' && player.state==='dead') {
          assert.ok(e.alive,test+' lost the threat');
          if (striker) {
            assert.ok(notice && lock && notice.n<lock.n && active<n,test+' missing warning or strike');
            assert.ok((active-lock.n)*dt>=STRIKER.wind,test+' glove went live too early');
            console.log('PASS',label,'notice',notice.d.toFixed(2),'m, lock',lock.d.toFixed(2),
              'm, warning to hit',((n-lock.n)*dt).toFixed(3),'s');
          }
          return;
        }
        assert.notEqual(player.state,'dead',test+' took a hit');
        if (action==='spin' || action==='slide') {
          if (e.alive) continue;
          assert.ok(press!=null && !e.signal?.visible && !e.mind.locked && !e.mind.sweeping &&
            (!e.attackBox || e.attackBox.isEmpty()),test+' did not cancel the attack');
          if (striker) assert.ok(lock && press>lock.n && active==null,test+' must interrupt before the glove is live');
          return;
        }
        if (remaining()<=-3) {
          assert.ok(action!=='run' && player.grounded && e.alive,test+' missed the encounter');
          if (action==='dodge') assert.ok(lock && active>lock.n,test+' never drew a punch');
          if (action==='pass') assert.ok(!lock && active==null,test+' committed outside its line');
          return;
        }
      }
      assert.fail(test+' stalled at '+player.pos.toArray());
    }
    const actions = striker ? ['run','spin','slide','dodge','pass'] : ['run','spin','pass'];
    for (const action of actions) run(action);
    console.log('PASS',label,actions.join(', '));
  }

  for (const id of ['treehouse-trail','sky']) {
    const level = new Level(scene,findLevel(id));
    try {
      scene.updateMatrixWorld(true);
      const ordered = kind=>level.enemies.filter(e=>e.kind===kind).sort((a,b)=>b.homePosition.z-a.homePosition.z);
      if (id==='treehouse-trail') {
        const [stack,climb] = ordered('striker');
        encounter(level,ordered('grunt')[0],'Treehouse clearing',6.4,-2.4);
        encounter(level,stack,'Treehouse stack',13,3.5);
        encounter(level,climb,'Treehouse climb',13,-3.5);
      } else encounter(level,ordered('spiker')[0],'Sky lookout',4.1,1.2);
    } finally {
      level.dispose();
    }
  }
},{levelEntry:start,vitePlugins}).finally(()=>{ console.warn=warn; });
