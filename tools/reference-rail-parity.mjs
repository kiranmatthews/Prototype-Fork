import assert from 'node:assert/strict';
import { makeInput } from './jungle-cup-harness.mjs';

// Imported courses retain measured rail geometry. Changing the historical
// rider stats or the venue must leave the live approach and departure intact.
export function compareReferenceRails({ THREE, Player, Level, scene, CONST }, Rail, reference) {
  const samples=[];
  for(const pitch of [-.15,0,.15]) for(const dir of [-1,1]) {
    const rail=new Rail([new THREE.Vector3(0,12,30),new THREE.Vector3(0,12+60*pitch,-30)],false);
    const position=rail.pointAt(rail.totalLength/2), heading=rail.tangentAt(rail.totalLength/2).multiplyScalar(dir).setY(0).normalize();
    const traces=[];
    for(const park of [false,true]) {
      const level=new Level(scene,{id:'measured-rail-parity',name:'Measured rail',data:{spawn:[0,0,0],killY:-40,skatepark:park,
        ...(park?{skateReference:reference}:{}),components:[{t:'platform',p:[0,-.5,0],s:[160,1,160],edgeGrinding:false},{t:'gate',p:[70,0,-70]}]}});
      try {
        scene.updateMatrixWorld(true);
        const p=new Player(scene);p.rawInput=makeInput();p.respawn(level,true,true,{position,heading});
        p.pos.copy(position);p.prevPos.copy(position);p.camDir.copy(heading);p.axisF.copy(heading);p.axisL.set(-heading.z,0,heading.x);
        p.state='air';p.grounded=false;p.freeSkate=p.airFromSkate=true;p.speed=16;p.vVel=-1;
        p.enterGrind(rail,rail.closest(position),level);p.balanceBoostT=4;
        const trace=[];
        for(let i=0;i<55;i++){
          p.step(CONST.fixedStep,makeInput({grindHeld:i<30,jumpHeld:i<30,jumpPressed:i===0,jumpReleased:i===30}),level);
          trace.push([p.state,p.grindDir,p.grindVel,p.speed,p.vVel,...p.pos.toArray()]);
        }
        assert.ok(trace.some(s=>s[0]==='grind') && trace.some(s=>s[0]==='air'));
        assert.equal(trace[0][1],dir);
        traces.push(trace);scene.remove(p.group);
      } finally {level.dispose();}
    }
    assert.deepEqual(traces[0],traces[1]);
    samples.push({pitch,direction:dir,steps:traces[0].length});
  }
  return samples;
}
