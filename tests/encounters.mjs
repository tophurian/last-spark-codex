import assert from 'node:assert/strict';
import {create,step,migrate,guardians,bosses} from '../rules.js';

function enter(g){
  for(const p of g.players)Object.assign(p,{x:23,y:6});
  g.gather=.31;step(g);
}
function roll(seed,depth,hall){
  const g=create(['adventurer'],seed);
  g.dungeon=depth;g.combat=(depth-1)*4;
  g.total=depth<4?4:5;g.room=hall?g.total-1:1;
  enter(g);
  assert.equal(g.boss,hall);
  g.players[0].inv=60;
  return g;
}
// Sample ordinary rooms after every chassis has unlocked. Use the first
// matching roll, preserving the generated terrain, timers and attack data.
function isolate(types,match=()=>true){
  const hall=types.some(t=>Object.hasOwn(bosses,t));
  for(let seed=1;seed<=1024;seed++){
    const g=roll(seed,hall?10:16,hall);
    const found=types.map(t=>g.enemies.find(e=>e.type===t&&match(e)));
    if(!found.every(Boolean))continue;
    g.enemies=found;return g;
  }
  assert.fail('No natural encounter for '+types.join(', '));
}
{
  const g=create(['guardian'],17);
  g.choice=2;g.challenge='boss_void';
  migrate(g);
  assert.ok(!Object.hasOwn(g,'choice'));
  assert.ok(!Object.hasOwn(g,'challenge'));
  enter(g);
  assert.deepEqual(g.enemies.map(e=>e.type),['corrupted','ram']);
}
for(const [depth,n] of [[1,1],[10,1],[11,2],[20,2],[21,3],[30,3],[31,4]]){
  for(const seed of [7,43,79,104]){
    const g=roll(seed,depth,true),bs=g.enemies.filter(e=>e.boss);
    assert.equal(bs.length,n);
    assert.equal(new Set(bs.map(e=>e.type)).size,n);
    assert.equal(new Set(bs.map(e=>e.x+','+e.y)).size,n);
    assert.equal(new Set(bs.map(e=>e.wait)).size,n);
  }
}
for(const [type,levels] of [['boss_splitter',5],['splitter',3]]){
  const g=isolate([type],e=>e.splits===levels);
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
  assert.equal(g.clears,g.boss?1:0);
}
for(const front of [true,false]){
  const g=isolate(['reflection']),e=g.enemies[0],p=g.players[0];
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
  const g=isolate(['medic','ram']),[medic,target]=g.enemies;
  Object.assign(medic,{x:5,y:5.5,speed:0});
  Object.assign(target,{x:8,y:5.5,hp:1,speed:0,wait:3});
  if(intercepted)Object.assign(g.players[0],{x:6.5,y:5.5});
  step(g);assert.ok(medic.orb);
  for(let n=0;n<8;n++)step(g,[],.1);
  assert.equal(target.hp>1,!intercepted);
}
{
  const g=isolate(['boss_forge']),forge=g.enemies[0];
  g.tiles[5*24+15].wall=true;
  for(let i=0;i<30;i++){
    step(g,[],.1);
    for(const e of g.enemies)assert.ok(!g.tiles[Math.floor(e.x)+24*Math.floor(e.y)].wall);
  }
  assert.ok(g.enemies.some(e=>e.forged===forge.id));
}
// Restore full rosters to include support abilities, escorts and linked foes.
const fights=[];
for(const [catalog,hall] of [[guardians,false],[bosses,true]]){
  const unseen=new Set(Object.keys(catalog));
  for(let seed=1;seed<=128&&unseen.size;seed++){
    const g=roll(seed,hall?10:16,hall);
    if(!g.enemies.some(e=>unseen.has(e.type)))continue;
    for(const e of g.enemies)unseen.delete(e.type);
    fights.push(g);
  }
  assert.deepEqual([...unseen],[]);
}
fights.push(isolate(['boss_void','hourglass']),isolate(['boss_kiln','magnet']));
for(const g of fights){
  const type=g.enemies.map(e=>e.type).join('+'),p=g.players[0];
  Object.assign(p,{x:11,y:6});
  for(let i=0;i<22;i++)step(g,[],.1);
  const saved=JSON.parse(JSON.stringify(g));
  migrate(saved);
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
console.log('Encounters passed • '+fights.length+' seeded restores, boss thresholds, split trees, reflection and healing.');
