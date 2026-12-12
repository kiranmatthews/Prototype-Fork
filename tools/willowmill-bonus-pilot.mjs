import assert from 'node:assert/strict';

export function runWillowmillBonus(r){
 let hold=0,jumps=0;
 for(let frame=0;frame<6000&&r.p.state!=='finished';frame++){
  const x=r.p.pos.x,targets=r.l.crates.filter(c=>c.alive&&!c.pending).sort((a,b)=>Math.abs(a.box.min.x-x)-Math.abs(b.box.min.x-x));
  const target=targets[0],delta=(target?(target.box.min.x+target.box.max.x)/2:50)-x;
  const direction=Math.abs(delta)>.75?Math.sign(delta):0;
  const edge=direction>0?((x>.2&&x<2)||(x>18.7&&x<20)):direction<0?((x>4&&x<5.8)||(x>22&&x<23.8)):false;
  const high=target&&Math.abs(delta)<1.3&&target.box.min.y>r.p.pos.y+.7;
  const start=r.p.grounded&&(edge||high)&&hold===0;
  if(start){hold=8;jumps++;}
  r.tick({moveX:direction,jumpHeld:hold>1,jumpPressed:start,jumpReleased:hold===1,
    spinHeld:frame%22<10,spinPressed:frame%22===0});
  if(hold>0)hold--;
  assert.notEqual(r.p.state,'dead',`bonus pilot died at ${r.p.pos.toArray()}`);
 }
 assert.equal(r.p.state,'finished','normal-input pilot must reach the actual return gate');
 assert.equal(r.p.cratesBroken,27,'normal-input pilot must collect every terrace reward and the gap life');
 assert.equal(r.p.totalDeaths,0);
 return jumps;
}
