import assert from 'node:assert/strict';
import {create,step,challenges,choiceIndex,atAltar} from '../rules.js';

function enter(g){
  for(const p of g.players)Object.assign(p,{x:23,y:6});
  g.gather=.31;step(g);
}
function trial(type,depth=1,hall=false){
  const g=create(['adventurer'],104);
  g.dungeon=depth;g.combat=(depth-1)*4;
  if(hall){g.total=depth<4?4:5;g.room=g.total-1}
  const p=g.players[0];
  Object.assign(p,{x:1.5,y:2.5});
  assert.ok(atAltar(g,p));
  if(type){
    const i=challenges.indexOf(type);
    assert.ok(i>=0);
    for(let n=0;n<i;n++)step(g,[{dm:1}],.04);
    step(g,[{take:true}]);
    assert.equal(g.challenge,type);
  }
  enter(g);
  assert.equal(g.boss,hall);
  assert.ok(!g.challenge);
  p.inv=60;
  return g;
}
{
  const g=create(['guardian'],17),p=g.players[0];
  Object.assign(p,{x:1.5,y:2.5});
  step(g,[{lb:true}],.1);
  assert.equal(challenges[choiceIndex(g)],'boss_void');
  step(g,[{rb:true,skill:true,take:true}],.1);
  assert.equal(g.challenge,'reflection');
  assert.equal(p.cd,0);
  step(g,[{take:true}]);
  enter(g);
  assert.deepEqual(g.enemies.map(e=>e.type),['corrupted','ram']);
}
for(const [depth,n] of [[1,1],[10,1],[11,2],[20,2],[21,3],[30,3],[31,4]]){
  for(const choice of [null,'reflection','boss_void','duo_hourglass']){
    const g=trial(choice,depth,true),bs=g.enemies.filter(e=>e.boss);
    assert.equal(bs.length,n);
    assert.equal(new Set(bs.map(e=>e.type)).size,n);
    assert.equal(new Set(bs.map(e=>e.x+','+e.y)).size,n);
    assert.equal(new Set(bs.map(e=>e.wait)).size,n);
  }
}
for(const [type,levels] of [['boss_splitter',5],['bigger',3]]){
  const g=trial(type);
  for(let i=0;i<=levels;i++){
    assert.equal(g.enemies.length,2**i);
    assert.ok(!g.cleared);
    for(const e of g.enemies){
      assert.equal(e.splits,levels-i);
      assert.equal(e.mini,i===levels);
      e.hp=0;
    }
    step(g);
  }
  assert.ok(g.cleared);
  assert.equal(g.kills,2**(levels+1)-1);
  assert.equal(g.clears,0);
}
for(const front of [true,false]){
  const g=trial('reflection'),e=g.enemies[0],p=g.players[0];
  Object.assign(e,{x:7,y:5.5,speed:0,a:Math.PI,stun:1});
  Object.assign(p,{x:front?4:10,y:5.5,inv:0});
  step(g,[{ranged:true,ax:front?1:-1}],.1);
  step(g,[],.14);
  if(front){
    assert.equal(e.hp,e.maxHp);
    assert.ok(g.shots.some(s=>!s.friendly&&s.vx<0&&s.owner===e.id));
    step(g,[],.15);step(g,[],.15);
    assert.ok(p.hp<p.maxHp);
    assert.equal(p.stats.dealt,0);
  }else assert.ok(e.hp<e.maxHp);
}
for(const intercepted of [true,false]){
  const g=trial('medic'),[medic,target]=g.enemies;
  Object.assign(medic,{x:5,y:5.5,speed:0});
  Object.assign(target,{x:8,y:5.5,hp:1,speed:0,wait:3});
  if(intercepted)Object.assign(g.players[0],{x:6.5,y:5.5});
  step(g);assert.ok(medic.orb);
  for(let n=0;n<8;n++)step(g,[],.1);
  assert.equal(target.hp>1,!intercepted);
}
{
  const g=trial('boss_forge'),forge=g.enemies[0];
  g.tiles[5*24+15].wall=true;
  for(let i=0;i<30;i++){
    step(g,[],.1);
    for(const e of g.enemies)assert.ok(!g.tiles[Math.floor(e.x)+24*Math.floor(e.y)].wall);
  }
  assert.ok(g.enemies.some(e=>e.forged===forge.id));
}
for(const type of challenges){
  const g=trial(type),p=g.players[0];
  Object.assign(p,{x:11,y:6});
  for(let i=0;i<22;i++)step(g,[],.1);
  const saved=JSON.parse(JSON.stringify(g));
  for(let i=0;i<34;i++){
    step(g,[],.1);step(saved,[],.1);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(g)),JSON.parse(JSON.stringify(saved)),type+' save and restore');
  for(let i=0;i<6&&!g.cleared;i++){
    for(const e of g.enemies)e.hp=0;
    step(g);
  }
  assert.ok(g.cleared,type+' clears');
  assert.ok(!g.tiles.some(t=>t.barricade));
}
console.log('Encounters passed • '+challenges.length+' altar selections, mid-fight restores, boss thresholds, split trees, reflection and healing.');
