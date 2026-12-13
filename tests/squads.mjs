import assert from 'node:assert/strict';
import {create,step} from '../rules.js';

function room(depth,seed,pressure=0,boost=0,n=1){
  const g=create(Array(n).fill('guardian'),seed);
  g.dungeon=depth;
  g.combat=4*(depth-1);
  g.momentum=pressure;
  g.team.might=g.team.coil=boost;
  for(const p of g.players)Object.assign(p,{x:23,y:6});
  g.gather=.31;
  step(g);
  return g;
}
const unlock={shield:2,miner:3,pulse:4,repair:5,commander:6};
const examples={};
let ordinary=0,quick=0;
for(const depth of [1,2,3,4,5,6,7,8,15,30]){
  let unlinked=0,elite=0;
  for(let i=0;i<96;i++){
    const g=room(depth,941*i);
    assert.equal(g.enemies.length,new Set(g.enemies.map(e=>e.id)).size);
    if(!g.enemies.some(e=>e.buddy))unlinked++;
    for(const e of g.enemies){
      if(e.type==='repair'||e.type==='commander')assert.ok(e.buddy);
      if(!e.buddy)continue;
      const mate=g.enemies.find(q=>q.id===e.buddy);
      assert.equal(mate.buddy,e.id);
      if(unlock[e.type]){
        assert.ok(depth>=unlock[e.type]);
        if(depth===unlock[e.type])examples[e.type]=g;
      }
      if(e.elite){
        assert.ok(depth>=8&&e.element&&mate.elite);
        assert.equal(g.enemies.filter(q=>q.buddy).length,4);
        elite++;
      }
    }
    if(depth===4){
      ordinary+=Number(!!g.enemies[0].buddy);
      quick+=Number(!!room(depth,941*i,3).enemies[0].buddy);
    }
  }
  assert.ok(unlinked>0,'Always allow ordinary encounters');
  if(depth>=8)assert.ok(elite>0);
}
assert.ok(quick>ordinary);
assert.deepEqual(Object.keys(examples).sort(),Object.keys(unlock).sort());

// Isolate two real partners in the open lane for controlled combat checks.
function duo(type){
  const g=structuredClone(examples[type]),p=g.players[0];
  const a=g.enemies.find(e=>e.type===type),b=g.enemies.find(e=>e.id===a.buddy);
  g.enemies=[a,b];
  Object.assign(p,{x:3,y:5.5,inv:30});
  for(const [i,e] of g.enemies.entries()){
    Object.assign(e,{x:5+i*2,y:5.5,a:Math.PI,speed:0,wait:0,trait:'',element:null});
  }
  return {g,p,a,b};
}
function run(g,frames){
  for(let i=0;i<frames;i++)step(g);
}
for(const flank of [false,true]){
  const {g,p,b}=duo('shield');
  if(flank)p.x=9;
  step(g,[{skill:true,ax:flank?-1:1}]);
  assert.equal(b.hp,b.maxHp-(flank?2:.7));
}
{
  const {g,a,b}=duo('miner');
  step(g);
  assert.equal(a.cast.action,'mine');
  const {x,y}=a.cast;
  assert.ok(y!==a.y);
  assert.equal(b.cast,null);
  run(g,33);
  assert.ok(g.shots.some(s=>s.type==='mine'&&s.x===x&&s.y===y));
  assert.equal(b.cast.action,'charge');
}
{
  const {g,p,a,b}=duo('pulse');
  step(g);
  assert.equal(a.cast.action,'pulse');
  assert.equal(b.cast,null);
  run(g,60);
  assert.equal(b.cast.action,'blink');
  assert.ok(Math.hypot(b.cast.x-p.x,b.cast.y-p.y)>1);
}
for(const action of ['repair','rally']){
  const {g,a,b}=duo(action==='repair'?'repair':'commander');
  b.hp-=5;
  const before=b.hp;
  step(g);
  assert.equal(a.cast.action,action);
  const saved=JSON.parse(JSON.stringify(g));
  const stopped=structuredClone(g);
  stopped.enemies[0].stun=.3;
  run(stopped,72);
  assert.equal(stopped.enemies[1].hp,before);
  assert.ok(!stopped.enemies[1].rally);
  run(g,72);run(saved,72);
  assert.deepEqual(g,saved);
  if(action==='repair'){
    assert.ok(b.hp>before&&b.hp<=b.maxHp);
  }else{
    assert.ok(b.rally>0);
    run(g,198);assert.equal(b.rally,0);
  }
  b.hp=0;a.wait=0;a.stage='track';step(g);
  assert.equal(a.cast.action,'shot','Support must still fight alone');
}
{
  const base=room(10,9),strong=room(10,9,0,3),party=room(10,9,0,3,2);
  assert.ok(strong.enemies[0].hp>base.enemies[0].hp);
  assert.ok(strong.enemies[0].hp<base.enemies[0].hp*16);
  assert.ok(party.enemies[0].hp>strong.enemies[0].hp);
  assert.equal(room(1,88).enemies[0].hp,room(1,88,0,100).enemies[0].hp);
}
console.log('Squads passed • 960 seeded rooms, unlocks, flanking, coordinated attacks, healing, rally, interruption and restores.');
