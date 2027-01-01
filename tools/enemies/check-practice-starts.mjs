// Optional course sweep. Run with node --expose-gc tools/enemies/check-practice-starts.mjs [course-id ...]
// Exercise the real checkpoint order and mounted state on every distinct approach.
// No authored enemy count, level position or practice key is part of the contract.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const seed = { id:'start', name:'Practice', data:{ v:1, name:'Practice', spawn:[0,.1,3], killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[8,1,12]},{t:'gate',p:[0,0,-4]}] } };
const vitePlugins = [{ name:'practice-starts', config:()=>({
  cacheDir:'node_modules/.vite-practice-starts', publicDir:false, json:{stringify:true},
  server:{hmr:false,ws:false}, optimizeDeps:{noDiscovery:true,include:[]},
}) }];

await withSkateRuntime(async ({THREE:T, Level, CONST, server, player})=>{
  const load = path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {findLevel} = await load('level');
  const {courses,coursePractice} = await load('enemies/coursePlacements');
  const {isGreyboxLevel,loadGreyboxLevel} = await load('greyboxLevels');
  const {practiceOpponent} = await load('enemies/practice');
  const wanted = new Set(process.argv.slice(2));
  for (const id of wanted) assert.ok(courses.some(c=>c.levelId===id),'Unknown campaign course '+id);
  const warn = console.warn;
  console.warn = (...args)=>{
    const response = args[1]?.response;
    if (response?.url === '' && response.status === 404 && /^(Crate|Metal|Explosive) sculpt could not load/.test(args[0])) return;
    warn(...args);
  };

  let actors=0, starts=0, mounted=0, checkpointStarts=0, routes=0;
  const dt = CONST.fixedStep;
  player.competitionMode=false;
  for (const {levelId:id} of courses) {
    if (wanted.size && !wanted.has(id)) continue;
    const posts = await coursePractice(id);
    if (!posts.length) continue;
    const entry = isGreyboxLevel(id) ? (await loadGreyboxLevel(id)).entry : findLevel(id);
    const scene = new T.Scene(), level = new Level(scene,entry);
    try {
      level.update(0);
      scene.updateMatrixWorld(true);
      const seen = new Set();
      for (const post of posts) {
        const actor = practiceOpponent(level,post);
        assert.ok(actor,id+' missing actor '+post.key);
        assert.ok(!seen.has(actor),id+' used the same actor twice');
        seen.add(actor);
        actors++;
      }
      const stops = new Set(posts.map(p=>p.stop));
      for (const stop of stops) {
        const label = id+' / stop '+stop;
        const cp = level.checkpoints[stop-1];
        const tick = controls=>{
          const input = makeInput(controls);
          player.step(dt,input,level);
          level.update(dt);
          player.flushLevelCrateRewards(level);
          player.commitRenderStep(level);
        };
        function checkStart() {
          assert.equal(level.checkpoints.indexOf(level.activeCheckpoint)+1,stop,label+' bank');
          assert.ok(level.currentSpawn.distanceTo(cp?.spawnPos??level.spawnPos)<.01,label+' spawn');
          if (cp) assert.equal(cp.mesh.visible,false,label+' spent crate');
          assert.ok(player.grounded,label+' footing');
          assert.notEqual(player.state,'dead',label);
        }
        player.respawn(level,true);
        player.ttActive=false;
        tick({practiceStart:stop});
        checkStart();
        const at=player.pos.clone(), board=player.boardCombat;
        if (board) mounted++;
        if (stop) checkpointStarts++;
        starts++;
        for (let i=1;i<36;i++) {
          tick();
          assert.notEqual(player.state,'dead',label+' life lost at rest');
        }
        assert.ok(player.grounded,label+' no support after settling');
        function checkRetry(action) {
          checkStart();
          assert.equal(player.boardCombat,board,label+' board after '+action);
          assert.ok(player.pos.distanceTo(at)<.1,label+' return after '+action);
        }
        player.respawn(level,false);
        tick();
        checkRetry('death');
        if (stop<level.checkpoints.length) tick({warpForwardPressed:true});
        tick({practiceStart:stop,restartPressed:true});
        tick();
        checkRetry('restart');
      }
      console.log('PASS',id,posts.length,'opponents,',stops.size,'approaches');
      routes++;
    } finally {
      level.dispose();
    }
    await new Promise(resolve=>setImmediate(resolve));
    if (process.memoryUsage().rss>3e9 || routes%5===0) global.gc?.();
  }
  console.log('PASS',routes,'courses,',actors,'opponents,',starts,'starts including',checkpointStarts,
    'at checkpoints and',mounted,'mounted. Checked first entry, settling, respawn and restart.');
},{levelEntry:seed,vitePlugins});
