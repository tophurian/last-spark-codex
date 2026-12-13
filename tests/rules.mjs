// Headless integration tests. Exercise the same public entry points as the game.
import assert from 'node:assert/strict';
import { create, step, addPlayer, nearItem, current, equip, unequip, drop, weapons, guardians, powers, parts, recentDps, weaponDps } from '../rules.js';

const heroes=['adventurer','guardian','portal','cactus','armadillo'];
function run(g,count,control={}) {
  for(let i=0;i<count;i++)step(g,[control]);
}
function stand(p,o) {p.x=o.x;p.y=o.y}
function exit(g) {
  for(const p of g.players)stand(p,{x:23,y:6});
  g.gather=.3;
  step(g);
}
function arena(hero='adventurer',seed=70) {
  const g=create([hero],seed);
  exit(g);
  assert.equal(g.room,2);
  assert.deepEqual(g.enemies.map(e=>e.type),['corrupted','ram']);
  return g;
}
function removeWave(g) {
  for(let pass=0;pass<6&&!g.cleared;pass++) {
    for(const e of g.enemies)e.hp=0;
    step(g);
  }
  assert.ok(g.cleared);
}
function grab(g,p,item) {
  stand(p,item);
  assert.equal(nearItem(g,p),item);
  step(g,g.players.map(q=>q===p?{take:true}:{}));
}
function dummy(g,x,y) {
  const e=g.enemies[0];
  g.enemies.length=1;
  Object.assign(e,{x,y,speed:0,hp:40,maxHp:40,touch:0});
  return e;
}
function checkLayout(g) {
  assert.equal(g.tiles.length,288);
  for(let x=0;x<24;x++)for(const y of [5,6]){
    const t=g.tiles[y*24+x];
    assert.ok(t.h===0&&!t.wall&&!t.hazard);
  }
  const offsets={N:-24,S:24,E:1,W:-1};
  for(let k=0;k<g.tiles.length;k++){
    const t=g.tiles[k];
    if(t.ramp){
      const next=g.tiles[k+offsets[t.ramp]];
      assert.ok(!t.wall&&!next.wall&&next.h===t.h+1,'A ramp has to reach walkable ground');
    }
  }
}

// Reproducible generation and exact mid-fight snapshots, including attacks.
{
  const g=arena('guardian');
  assert.deepEqual(g,arena('guardian'));
  run(g,4,{both:true,x:1});
  assert.ok(g.swings.length&&g.shots.length);
  const copy=JSON.parse(JSON.stringify(g));
  for(let i=0;i<230;i++){
    const input={x:Math.sin(i/25),ax:1,both:true,jump:i===8,skill:i===152};
    step(g,[input]);step(copy,[input]);
  }
  assert.deepEqual(g,copy);
}

// A team takes exactly one shared relic. Holding both attacks cannot take it.
{
  const g=create(heroes,1,2),p=g.players[0];
  assert.equal(g.players.length,4);assert.equal(addPlayer(g,'guardian'),null);
  assert.equal(g.powers.length,2);
  const offer=g.items[0];
  stand(p,offer);run(g,30,{both:true});
  assert.equal(g.items.length,2);assert.equal(g.powers.length,2);
  grab(g,p,offer);assert.equal(g.items.length,0);assert.equal(g.powers.length,3);
  // A lost controller can never hold the party at the exit.
  for(const q of g.players.slice(1))q.inactive=true;
  run(g,270,{x:1});
  assert.equal(g.room,2);
}

// Sample real procedural rolls, rather than injecting handcrafted item definitions.
const rolled=new Map(),types=new Set(),bosses=new Set(),relics=new Set(),pieces=new Map();
for(let seed=0;seed<28;seed++){
  const g=create(heroes.slice(0,4),seed);
  for(let j=0;j<52;j++){
    checkLayout(g);
    const choices=g.items.filter(i=>i.kind==='power');
    assert.equal(choices.length,2);assert.notEqual(choices[0].type,choices[1].type);
    for(const item of g.items) {
      if(item.kind==='power')relics.add(item.type+item.tier);
      else if(item.kind==='part')pieces.set(item.type,item);
      else rolled.set(item.type,item);
    }
    exit(g);
    for(const e of g.enemies){
      if(e.boss)bosses.add((e.pattern||'')+e.type);
      else types.add(e.type);
    }
    removeWave(g);
  }
  assert.ok(g.clears>=2);
}
assert.equal(rolled.size,Object.keys(weapons).length);
assert.equal(rolled.size,27);assert.equal(types.size,Object.keys(guardians).length);
assert.equal(bosses.size,16);assert.equal(pieces.size,Object.keys(parts).length);
assert.equal(relics.size,Object.keys(powers).length*3);

function close(actual,expected) {
  assert.ok(Math.abs(actual-expected)<1e-8,`Expected ${expected}, got ${actual}`);
}

// Two beams a second apart. The finishing blow only earns the remaining HP.
{
  const g=arena('guardian'),a=g.players[0],b=addPlayer(g,'guardian');
  const e=dummy(g,5.5,a.y);
  e.hp=2.5;
  close(recentDps(g,a),0);
  g.time=1-1/60;step(g,[{skill:true},{}]);
  g.time=2-1/60;step(g,[{},{skill:true}]);
  close(recentDps(g,a),2/5);
  close(recentDps(g,b),.5/5);
  const copy=JSON.parse(JSON.stringify(g));
  copy.time=5.999;close(recentDps(copy,copy.players[0]),2/5);
  copy.time=6;close(recentDps(copy,copy.players[0]),0);
  close(recentDps(copy,copy.players[1]),.5/5);
  copy.time=7;close(recentDps(copy,copy.players[1]),0);
}

// Nominal throughput counts each direct pellet once, regardless of targets.
{
  const g=arena(),p=g.players[0],sword=current(p,'melee');
  close(weaponDps(g,p,sword),sword.dmg/sword.delay);
  g.team.might=.3;g.team.coil=.16;
  const rate=w=>w.dmg*1.3*1.16/w.delay;
  const bow={...rolled.get('scatter'),mod:'Twin'};
  close(weaponDps(g,p,bow),rate(bow)*(5+.48));
  for(const [slot,key] of ['split','rail','core_fire'].entries()){
    const piece={...pieces.get(key),uid:++g.uid};
    p.bag.push(piece);assert.ok(equip(p,piece.uid,slot));
  }
  close(weaponDps(g,p,bow),rate(bow)*(5+3*.48));
  close(weaponDps(g,p,sword),rate(sword));
  const arc={...rolled.get('arc'),mod:'Forked'};
  close(weaponDps(g,p,arc),rate(arc)*(1+2*.48)*1.15);
}

// A complete firing cycle with each rolled weapon. Array IDs stand in for
// individual equipment slots even when multiple weapons have the same name.
for(const item of rolled.values()){
  const g=arena(),p=g.players[0];
  const close=item.kind==='melee';
  const e=dummy(g,p.x+(close?.81:4.1),p.y);
  const fresh={...item,uid:++g.uid,owner:-1,x:4.5,y:6};
  p.bag.push(fresh);assert.ok(equip(p,fresh.uid,1));
  assert.equal(current(p),fresh);
  run(g,96,{ax:1,[fresh.kind]:true});
  assert.ok(e.hp<40,'No hit for '+fresh.name);
  assert.ok(Number.isFinite(p.stats.dealt));
}
{
  const g=arena(),p=g.players[0];
  for(const k of ['split','split','rail']){
    const a={...pieces.get(k),uid:++g.uid};
    p.bag.push(a);assert.ok(equip(p,a.uid,p.part.indexOf(null)));
  }
  step(g,[{ranged:true}]);
  assert.equal(g.shots.length,5);assert.ok(g.shots.every(s=>s.pierce));
  const bow=current(p);
  assert.ok(drop(g,p,bow.uid));assert.ok(!p.bag.includes(bow));
  assert.equal(drop(g,p,current(p).uid),false);
  assert.equal(unequip(p,'melee',0),false);
  grab(g,p,g.items.find(w=>w.uid===bow.uid));
  assert.equal(current(p).uid,bow.uid);
}

// Height transitions. A ledge needs a jump, but ramps and descending never do.
{
  const g=create(['adventurer'],11),p=g.players[0];
  g.tiles[5*24+2].h=1;
  run(g,18,{x:1});assert.ok(p.x<2);
  step(g,[{x:1,jump:true}]);run(g,9,{x:1});assert.ok(p.x>2&&p.lift>0);
  run(g,30);run(g,13,{x:-1});assert.ok(p.x<2);
  g.tiles[5*24+1].ramp='E';run(g,16,{x:1});
  assert.ok(p.x>2);assert.equal(p.air,0);
  p.x=1.9;g.tiles[5*24+1].ramp=null;
  run(g,4,{x:1,autoJump:true});assert.ok(p.air>0&&p.x>2);
}
{
  const g=arena('armadillo'),p=g.players[0];p.inv=0;
  g.tiles[5*24+1].hazard='hot';g.tiles[5*24+1].dmg=3;
  step(g,[{skill:true,both:true}]);
  assert.ok(p.ball>0);assert.equal(g.shots.length+g.swings.length,0);
  assert.equal(p.hp,5);
  step(g,[{skill:true}]);assert.ok(p.cd>0&&!p.ball);
  run(g,15);assert.equal(p.hp,2);
}
{
  const g=arena('guardian'),p=g.players[0],e=dummy(g,5.5,p.y);
  step(g,[{skill:true}]);assert.equal(e.hp,38);assert.equal(p.cd,4.2);
  assert.ok(g.fx.some(f=>f.kind==='beam'));
}
{
  const g=arena('cactus'),p=g.players[0],e=dummy(g,2.5,p.y);
  step(g,[{skill:true}]);assert.ok(Math.abs(e.x-3.5)<.01);
  assert.ok(e.hp<40);
}
{
  const g=arena('portal'),p=g.players[0];dummy(g,18.5,6.5);
  step(g,[{skill:true}]);run(g,65,{x:1});step(g,[{skill:true}]);
  assert.equal(g.portals.length,2);
  run(g,60);assert.ok(p.x>5,'Standing on your new portal stays put');
  stand(p,g.portals[0]);step(g);assert.ok(p.x>5);
  run(g,70);assert.ok(p.x>5,'No idle ping-pong');
  stand(g.enemies[0],g.portals[0]);step(g);assert.ok(g.enemies[0].x>5);
}
{
  const g=arena('adventurer'),p=g.players[0],ally=addPlayer(g,'guardian');
  p.inv=0;p.hp=1;stand(p,g.enemies[0]);step(g);
  assert.ok(p.ghost&&!g.over);
  step(g,[{both:true,skill:true}]);assert.ok(!p.dash&&!g.swings.length&&!g.shots.length);
  removeWave(g);
  const vital=g.items.find(w=>w.type==='vital');assert.ok(vital);
  grab(g,ally,vital);assert.ok(!p.ghost&&p.hp>0);
}
console.log('Rules passed • deterministic saves, 1456 rooms, 5 heroes, 27 weapons, 24 relic rolls, 7 parts, 31 enemies and 16 boss combinations.');
