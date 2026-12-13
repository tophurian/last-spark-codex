import assert from 'node:assert/strict';
import { create, current, drop, equip, nearItem, step } from '../rules.js';

// Transfer real starter gear using the in-game drop and take paths.
function collect(g,p,item) {
  p.x=item.x;p.y=item.y;
  assert.equal(nearItem(g,p),item);
  step(g,g.players.map(q=>q===p?{take:true}:{}));
  assert.ok(!g.items.includes(item));
  assert.equal(p.bag.filter(w=>w.uid===item.uid).length,1);
}
function trade(g,p,donor,kind) {
  const uid=current(donor,kind).uid;
  assert.ok(drop(g,donor,uid));
  collect(g,p,g.items.find(w=>w.uid===uid));
  assert.equal(current(p).uid,uid);
  assert.equal(current(p,kind).uid,uid);
  return uid;
}

for(const kind of ['melee','ranged']) {
  const other=kind==='melee'?'ranged':'melee';
  const g=create(['adventurer','guardian','portal','cactus'],51);
  const [p,a,b,c]=g.players;
  assert.equal(current(p).kind,'melee');
  assert.equal(current(b).kind,'ranged');
  const original=current(p,kind).uid;
  const untouched=current(p,other).uid;
  const first=trade(g,p,a,kind);
  assert.deepEqual(p[kind],[first,null,null]);
  assert.ok(p.bag.some(w=>w.uid===original));

  // Fill all three slots. Switch focus to the opposite kind before taking
  // another weapon to exercise separate active indices.
  assert.ok(equip(p,original,2));
  const second=trade(g,p,b,kind);
  assert.deepEqual(p[kind],[first,null,second]);
  assert.ok(equip(p,original,1));
  assert.ok(equip(p,untouched,0));
  const third=trade(g,p,c,kind);
  assert.deepEqual(p[kind],[first,third,second]);
  assert.deepEqual(p[other],[untouched,null,null]);
  assert.ok(equip(p,original,1));
  assert.deepEqual(p[kind],[first,original,second]);

  // Recover a dropped weapon with no slots currently equipped in that kind.
  const recovered=current(p,kind).uid;
  assert.ok(drop(g,p,recovered));
  assert.equal(current(p,kind).uid,first);
  collect(g,a,g.items.find(w=>w.uid===recovered));
  assert.equal(current(a).uid,recovered);
  assert.deepEqual(a[kind],[recovered,null,null]);
}

// Parts still auto-fill the bench, then overflow into the bag.
{
  const g=create(['guardian'],7),p=g.players[0];
  const held=current(p).uid,ids=[];
  for(let i=0;i<4;i++){
    const item={kind:'part',type:'rail',name:'Rail Barrel',uid:++g.uid,owner:-1,x:5,y:6};
    ids.push(item.uid);g.items.push(item);
    collect(g,p,item);
  }
  assert.deepEqual(p.part,ids.slice(0,3));
  assert.equal(current(p).uid,held);
}
console.log('Pickup passed • active slot replacement, backpack, re-equipping, drops and workbench overflow.');
