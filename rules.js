// Last Spark · simulation. Positions are tile units. State, including the RNG,
// remains plain data so snapshots work in the browser, online and on disk.
const W = 24, H = 12, TURN = 2 * Math.PI, AIR = .43;
const {cos, sin, abs, min, max, hypot, floor, round, atan2} = Math;
const clamp = (n,lo,hi) => max(lo,min(hi,n));
const angle = (o,b) => atan2(b.y-o.y,b.x-o.x);
const distance = (o,b) => hypot(b.x-o.x,b.y-o.y);
const point = (o,a,d) => ({x:o.x+cos(a)*d,y:o.y+sin(a)*d});
const delta = a => atan2(sin(a),cos(a));
const limit = (o,k,dt) => o[k] = max(0,(o[k]||0)-dt);
const scale = v => round(100*v)/100;
const present = p => !p.inactive && !p.ghost;
const active = e => e.hp>0 && !e.hidden;
const index = (x,y) => x<0||x>=W||y<0||y>=H ? -1 : floor(x)+W*floor(y);
const location = o => index(o.x,o.y);
const middle = i => ({x:i%W+.5,y:floor(i/W)+.5});
const tile = (g,o) => g.tiles[location(o)];
const neighbors = [[1,0,'E'],[0,-1,'N'],[-1,0,'W'],[0,1,'S']];
function random(g) {
  g.rng = (Math.imul(1664525,g.rng)+1013904223)>>>0;
  return g.rng/4294967296;
}
const roll = (g,length) => floor(random(g)*length);
const pick = (g,values) => values[roll(g,values.length)];
function nearest(o,objects,range=Infinity,valid=()=>true) {
  let best=null;
  for (const q of objects) {
    const d=distance(o,q);
    if (d<range && valid(q)) { range=d; best=q; }
  }
  return best;
}
function lineDist(p,s) {
  const dx=s.x2-s.x,dy=s.y2-s.y;
  const u=clamp(((p.x-s.x)*dx+(p.y-s.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return hypot(s.x+u*dx-p.x,s.y+u*dy-p.y);
}
const cyan='#59e7ff', gold='#ffd768', red='#ff5e62', mint='#8affb8', violet='#d49bff';
const elements={acid:'#bdff49',fire:'#ff8945',storm:'#ffe94c',frost:'#90ddff'};
const sound=(g,name)=>{if(!g.sounds.includes(name))g.sounds.push(name)};
const say=(g,msg,t=2.2)=>{g.toast=msg;g.toastT=t};
function fx(g,kind,o,color,r=.45,t=.3,extra={}) {
  g.fx.push({kind,x:o.x,y:o.y,color,r,t,duration:t,...extra});
}
const beam=(g,o,b,color=cyan,r=.09,weapon=null)=>fx(g,'beam',o,color,r,.19,{x2:b.x,y2:b.y,weapon});
const text=(g,o,value,color)=>fx(g,'text',o,color,.4,.82,{text:String(value)});

// A compact blueprint is expanded into a persistent item at the moment it rolls.
// name, base damage, interval, reach (0 for ranged), effect
export const weapons={
  sword:['Sword',1,.4,1.55,'Fast, even cuts'],
  axe:['Battle Axe',1.65,.62,1.6,'A broad cleaving arc'],
  great:['Greatsword',2.6,.94,2.05,'Wide swing with knockback'],
  maul:['Maul',3,1,1.45,'Crushes and knocks enemies away'],
  daggers:['Daggers',.58,.19,1.17,'Rapid close cuts'],
  pike:['Pike',1.45,.53,2.5,'Stabs in a straight line'],
  whip:['Chain Whip',.93,.5,3.75,'A long narrow lash'],
  ring:['Ringblade',1.5,.88,1.65,'Sweeps a full circle'],
  flail:['Flail',2.1,1.22,2.24,'Heavy rotating strike'],
  bow:['Boltbow',1.2,.51,0,'Accurate medium-speed bolts'],
  scatter:['Scatterbow',.67,.88,0,'Fan of five close-range bolts'],
  javelin:['Javelin',2.3,.95,0,'Pierces groups in a line'],
  wand:['Seeker Wand',.96,.58,0,'Homes in on moving targets'],
  boom:['Boomerang',1.2,.89,0,'Strikes again on its return'],
  flask:['Blast Flask',2.5,1.15,0,'Arcs over obstacles and bursts'],
  arc:['Arc Caster',1.1,.76,0,'Lightning jumps to two neighbors'],
  blowgun:['Blowgun',.45,.27,0,'Darts poison on contact'],
  heavybow:['Heavy Crossbow',3,1.14,0,'Pierces and knocks back'],
  repeater:['Repeating Crossbow',.48,.16,0,'Rapid stream of bolts'],
  disc:['Ricochet Disc',1.4,.72,0,'Bounces three times'],
  stars:['Throwing Stars',.7,.58,0,'Three piercing shurikens'],
  ember:['Ember Staff',1.8,1,0,'Ignites enemies and clears acid'],
  froststaff:['Frost Staff',.75,.73,0,'Spreads three slowing shards'],
  storm:['Storm Staff',2,1.22,0,'Calls lightning on three foes ahead'],
  meteor:['Meteor Staff',3.7,1.85,0,'Delayed fiery blast'],
  gust:['Gust Wand',.8,.7,0,'Pushes enemies and clears acid'],
  prism:['Prism Wand',1.2,.57,0,'Splits into three rays on impact']
};
const kits={
  adventurer:['sword','bow',2.2], guardian:['axe','heavybow',4.2],
  portal:['daggers','wand',.7], cactus:['pike','blowgun',3.2], armadillo:['maul','disc',3]
};
export const bonus=hero=>kits[hero][2];
export const parts={
  split:['Split Barrel','Two extra shots with lower damage per shot.'],
  rail:['Rail Barrel','Faster piercing shots. Strengthens spells.'],
  coil:['Ricochet Coil','Shots rebound twice off stone.'],
  core_fire:['Fire Core','Ranged hits ignite enemies.'],
  core_frost:['Frost Core','Ranged hits slow movement.'],
  core_acid:['Acid Core','Poison enemies and weaken armor by 25%.'],
  core_storm:['Storm Core','Lightning arcs to another enemy.']
};
export const powers={
  boots:['Fleet Boots',[.1,.18,.25],n=>'+'+round(n*100)+'% movement speed'],
  ward:['Ward Charm',[.5,.75,1],n=>'+'+n+' armor. Each full point blocks 1 damage, minimum 1.'],
  vital:['Vital Core',[2,3,4],n=>'Revive allies and restore '+n+' HP'+(n>2?' • +1 max HP':'')],
  coil:['Quick Coil',[.1,.16,.22],n=>'+'+round(n*100)+'% attack speed'],
  rune:['Long Reach Rune',[.1,.16,.22],n=>'+'+round(n*100)+'% melee reach'],
  might:['Might Sigil',[.2,.3,.4],n=>'+'+round(n*100)+'% weapon damage'],
  aegis:['Aegis Loop',[.3,.5,.7],n=>'+'+n+'s immunity after taking damage'],
  focus:['Focus Lens',[.12,.2,.28],n=>'+'+round(n*100)+'% ability recharge speed']
};
const roman=['',' I',' II',' III'];
function grade(g) { return random(g)<max(.12,.59-.06*g.dungeon)?1:random(g)<max(.22,.82-.05*g.dungeon)?2:3; }
function weapon(g,type,tier=1,mod='') {
  const [title,power,interval,length,effect]=weapons[type];
  const dmg=scale(power*(1+.25*(tier-1))*(mod==='Heavy'?1.4:1));
  const delay=scale(interval*(mod==='Quick'?.75:mod==='Heavy'?1.12:1));
  const reach=scale(length*(mod==='Long'?1.3:1));
  const name=(mod?mod+' ':'')+title+roman[tier];
  const desc=effect+' • '+dmg+' dmg / '+delay+'s';
  return {uid:++g.uid,type,kind:length?'melee':'ranged',name,desc,tier,mod,dmg,delay,reach};
}
function rollWeapon(g,p) {
  const fresh=Object.keys(weapons).filter(t=>!p.bag.some(w=>w.type===t));
  const type=pick(g,fresh.length?fresh:Object.keys(weapons));
  const choices=['Heavy','Frost','Burning','Quick','Stunning'];
  if(weapons[type][3])choices.push('Long');
  if(['axe','great','daggers','maul','sword'].includes(type))choices.push('Sweeping');
  if(['meteor','flask','gust','ember'].includes(type))choices.push('Wide');
  else if(['arc','storm'].includes(type))choices.push('Forked');
  else if(!weapons[type][3])choices.push('Twin','Triple');
  return weapon(g,type,grade(g),pick(g,choices));
}
function part(g,type) {
  const [name,desc]=parts[type];
  return {uid:++g.uid,kind:'part',name,desc,type,tier:1};
}
function power(g,type,tier) {
  const [name,values,describe]=powers[type],v=values[tier-1];
  return {uid:++g.uid,kind:'power',type,name:name+roman[tier],tier,v,desc:describe(v)};
}
function absorb(g,item) {
  g.powers.push(item);
  if(item.type!=='vital') {g.team[item.type]+=item.v;return}
  for(const p of g.players){
    if(item.tier>1)p.maxHp++;
    const gain=min(p.maxHp-p.hp,item.v);
    p.hp+=gain;
    if(p.ghost)revive(g,p);
    if(gain)text(g,p,'+'+gain,mint);
  }
}
function revive(g,p) {
  p.ghost=false;p.killedBy='';p.inv=1.6;p.defeat=0;p.burn=0;
  fx(g,'ring',p,mint,1.4);sound(g,'revive');
}

const activeKey=kind=>kind==='melee'?'mi':'ri';
const find=(p,uid)=>p.bag.find(it=>it.uid===uid);
export function current(p,kind=p.last) {
  return find(p,p[kind][p[activeKey(kind)]])||null;
}
function normalize(p) {
  for(const k of ['melee','ranged'])if(!current(p,k))p[activeKey(k)]=max(0,p[k].findIndex(Boolean));
  if(!current(p))p.last=p.last==='melee'?'ranged':'melee';
}
export function equip(p,uid,slot) {
  const w=find(p,uid);
  if(!w||!Number.isInteger(slot)||slot<0||slot>=p[w.kind].length)return false;
  const slots=p[w.kind],before=slots.indexOf(uid);
  if(before>=0)slots[before]=slots[slot];
  slots[slot]=uid;
  if(w.kind!=='part'){p.last=w.kind;p[activeKey(w.kind)]=slot}
  return true;
}
export function unequip(p,kind,slot) {
  if(!['melee','ranged','part'].includes(kind)||!p[kind][slot])return false;
  if(kind!=='part'&&p.melee.concat(p.ranged).filter(Boolean).length===1)return false;
  p[kind][slot]=null; normalize(p);
  return true;
}
function stash(p,w) {
  p.bag.push(w);
  // Weapons replace the active slot of their own kind. The displaced item
  // stays in the bag, and a spare slot only fills on a deliberate equip.
  if(w.kind!=='part')return equip(p,w.uid,p[activeKey(w.kind)]);
  const free=p.part.indexOf(null);
  return free>=0 && equip(p,w.uid,free);
}
function cycle(g,p,kind,d) {
  if(!d)return;
  const key=activeKey(kind);
  for(let i=1;i<=3;i++){
    const j=(p[key]+Math.sign(d)*i+3)%3;
    if(p[kind][j]){
      p[key]=j;p.last=kind;
      sound(g,'switch');return;
    }
  }
}
const place=(g,item,x,y,owner=-1)=>g.items.push({...item,x,y,owner});
export function drop(g,p,uid=current(p)?.uid) {
  const w=find(p,uid);
  if(!w||p.ghost)return false;
  const slot=p[w.kind].indexOf(uid);
  if(slot>=0&&!unequip(p,w.kind,slot))return false;
  p.bag.splice(p.bag.indexOf(w),1);
  let target=p;
  for(let d=.16;d<=1.35;d+=.16){
    const next=point(p,p.a,d);
    if(!tile(g,next)||tile(g,next).wall)break;
    target=next;
  }
  place(g,w,target.x,target.y);
  fx(g,'burst',target,gold);sound(g,'switch');
  return true;
}
export function nearItem(g,p) {
  if(!p||!present(p))return null;
  return nearest(p,g.items,.9,w=>w.owner<0||w.owner===p.id||g.players[w.owner]?.inactive);
}
function take(g,p) {
  const item=nearItem(g,p);
  if(!item)return;
  const {x,y,owner,...w}=item;
  if(w.kind==='power'){
    g.items=g.items.filter(q=>q.kind!=='power'); absorb(g,w);
    say(g,'Team  +  '+w.name);
  }else{
    g.items.splice(g.items.indexOf(item),1);
    const equipped=stash(p,w);
    say(g,'P'+(p.id+1)+'  •  '+w.name+(equipped?' equipped':' in backpack'));
  }
  sound(g,'loot');fx(g,'burst',item,gold,.8);
}

// Each gallery has a spine accessible without jumping, raised side terraces
// with a ramp for every level, and a reserved landing around the loot.
function terrain(g,entry) {
  const tiles=Array.from({length:W*H},()=>({h:0,wall:false,ramp:null,hazard:null}));
  const at=(x,y)=>tiles[index(x,y)];
  for(const top of [true,false]) {
    const f=top?1:-1,dir=top?'N':'S';
    for(let bay=0;bay<2;bay++){
      const x=3+9*bay+roll(g,2), y=top?0:H-1;
      const width=5+roll(g,3),depth=3+roll(g,2);
      for(let i=0;i<width;i++)for(let j=0;j<depth;j++)at(x+i,y+f*j).h=1;
      const mid=x+1+roll(g,width-2);
      at(mid,y+f*depth).ramp=dir;
      if(!entry||bay===1){
        const high=x+1+roll(g,width-3);
        for(let i=0;i<2;i++)at(high+i,y).h=2;
        at(high+roll(g,2),y+f).ramp=dir;
      }
      const gate=x+width;
      const gap=y+f*(2+roll(g,2));
      if(gate<21&&(!entry||bay===0))at(gate,gap).wall=true;
      const pillar=at(x+roll(g,width),y+f*(depth-1));
      if(pillar!==at(mid,y+f*(depth-1))&&random(g)<.55)pillar.wall=true;
    }
  }
  if(!entry){
    for(let n=0;n<2;n++){
      const x=(n?17:4)+roll(g,3),d=pick(g,[1,-1]);
      for(let y=0;y<H;y++){
        const t=at(x,y);
        if(t.wall||t.ramp||y===5||y===6)continue;
        if(random(g)<.83)Object.assign(t,{hazard:'stream',dx:0,dy:d});
      }
    }
    for(let side=0;side<2;side++){
      for(let i=0;i<5;i++){
        const x=3+roll(g,18), y=(side?7:0)+roll(g,5);
        const n=i<2?'vent':'hot',grade=1+roll(g,3);
        for(let j=0;j<2;j++){
          const t=at(x+j,y);
          if(t.wall||t.ramp||t.hazard||x+j>=21||(x+j>=7&&x+j<=16&&y===8))continue;
          Object.assign(t,{hazard:n,state:0,phase:j,dmg:grade});
        }
      }
    }
  }
  // Keep individual weapon drops, both team relics and the entry accessible.
  for(let x=7;x<=16;x++)for(let y=5;y<=8;y++){
    const t=at(x,y);t.wall=false;t.hazard=null;
    if(y===8&&x%4===0&&t.h===1&&!at(x,7).ramp&&at(x,7).h===0)at(x,7).ramp='S';
  }
  return tiles;
}
function ground(g,o) {
  const t=tile(g,o);
  if(!t)return 0;
  const a=o.x%1,b=o.y%1;
  return t.h+({E:a,W:1-a,N:1-b,S:b}[t.ramp]||0);
}
// Timed overlays restore the previous floor when they expire.
function coat(g,o,hazard,seconds) {
  const t=tile(g,o);
  if(!t||t.wall||t.ramp||g.cleared)return;
  if(!t.restore)t.restore={hazard:t.hazard,dmg:t.dmg||0};
  Object.assign(t,{hazard,dmg:hazard==='hot'?2:1,expires:g.time+seconds});
}
function uncover(t) {
  if(t.restore){Object.assign(t,t.restore);delete t.restore;delete t.expires}
}
function clean(g,o,r) {
  g.tiles.forEach((t,i)=>{if(t.hazard==='acid'&&distance(o,middle(i))<r+.4)uncover(t)});
}
function floorTick(g) {
  reserveFloor(g);
  for(const t of g.tiles){
    if(t.restore&&(g.cleared||t.expires<=g.time))uncover(t);
    if(t.hazard==='vent'){
      const wave=(g.time+(t.phase||0)*2.1)%4.2;
      t.state=g.cleared||wave<1.9?0:wave<2.85?1:2;
    }
  }
}
function dangerous(t) {
  return t.hazard==='hot'||t.hazard==='acid'||(t.hazard==='vent'&&t.state===2);
}
const baseActor=()=>({
  a:0,walk:0,moving:false,z:0,air:0,lift:0,vx:0,vy:0,rift:0,frame:0,hurt:0,burn:0
});
export const workbenchSize=10;
const blankSlots=(size=3)=>Array(size).fill(null);
// Grow old checkpoints and live parties in place, including offline seats.
// A deliberately unequipped part stays in the backpack.
export function migrate(g){
  for(const p of g.players){
    while(p.part.length<workbenchSize)p.part.push(null);
  }
}
export function addPlayer(g,hero) {
  if(!Object.hasOwn(kits,hero)||g.players.length>=4)return null;
  const id=g.players.length, hp=g.players[0]?.maxHp||5;
  const p={...baseActor(),id,hero,x:1.5,y:5.5,hp,maxHp:hp,cd:0,cdMax:bonus(hero),
    ghost:false,inactive:false,inv:1.4,ball:0,dash:0,defeat:0,anim:'idle',action:'',actionT:0,
    melee:blankSlots(),ranged:blankSlots(),part:blankSlots(workbenchSize),mi:0,ri:0,bag:[],last:'melee',
    meleeT:0,rangedT:0,stats:{dealt:0,taken:0,kills:0},killedBy:''};
  stash(p,weapon(g,kits[hero][0]));
  stash(p,weapon(g,kits[hero][1]));
  p.last=hero==='portal'?'ranged':'melee';
  if(g.tiles.length){
    const ally=g.players.find(present);
    if(ally){p.x=ally.x;p.y=ally.y;p.z=ground(g,p)}
    say(g,'Player '+(id+1)+' joined');
  }
  g.players.push(p);return p;
}
export function create(heroes,seed=Date.now(),legacy=0) {
  const g={
    seed,rng:seed>>>0,uid:0,time:0,dungeon:1,room:1,total:4,clears:0,combat:0,kills:0,
    over:false,players:[],team:Object.fromEntries(Object.keys(powers).map(k=>[k,0])),
    powers:[],sounds:[],tiles:[],toast:'',toastT:0
  };
  for(const hero of heroes)addPlayer(g,hero);
  if(!g.players.length)addPlayer(g,'adventurer');
  for(let i=0;i<min(5,legacy);i++)absorb(g,power(g,pick(g,Object.keys(powers).filter(t=>t!=='vital')),1));
  enter(g);
  return g;
}
function enter(g) {
  const entry=g.dungeon===1&&g.room===1;
  g.total=g.dungeon===1?4:min(5,3+floor(g.dungeon/2));
  g.boss=g.room===g.total;
  g.title=entry?'Entry Gate':g.boss?'Exit Hall':g.dungeon===1?(g.room===2?'Guardian Ambush':'Pulse Chamber'):
    pick(g,['Moonlit','Sunken','Silent','Echoing','Cinder','Copper','Shifting'])+' '+
    pick(g,['Vault','Causeway','Furnace','Keep','Court','Gallery','Aqueduct']);
  g.tiles=terrain(g,entry);g.roomTime=0;g.atExit=0;g.gather=0;
  g.cleared=entry;g.enemies=[];g.items=[];g.warnings=[];g.portals=[];
  g.fx=[];g.shots=[];g.swings=[];g.toast='';g.toastT=0;
  for(const p of g.players)Object.assign(p,baseActor(),{
    x:1.4+floor(p.id/2)*1.6,y:5.15+(p.id%2)*1.7,inv:1.2,ball:0,dash:0,actionT:0,anim:'idle',riftTile:-1
  });
  if(entry)rewards(g,true);
  else {g.combat++;encounter(g)}
}
function rewards(g,entry=false) {
  const keys=Object.keys(powers);
  const first=g.players.some(p=>p.ghost)?'vital':pick(g,keys);
  const second=pick(g,keys.filter(k=>k!==first));
  place(g,power(g,first,grade(g)),9.5,5.5);
  place(g,power(g,second,grade(g)),14.5,5.5);
  if(entry)return;
  if(g.boss||random(g)<.55)place(g,part(g,pick(g,Object.keys(parts))),12,6.5);
  const team=g.players.filter(p=>!p.inactive);
  team.forEach((p,i)=>place(g,rollWeapon(g,p),12+(i-(team.length-1)*.5)*2.15,8.5,p.id));
}
function clear(g) {
  // A streak of quick victories weights the next roll. Long fights ease it
  // back down. Never change the roster or health of a fight in progress.
  if(!g.boss){
    const fast=g.roomTime<7&&g.players.some(p=>present(p)&&recentDps(g,p)>0);
    g.momentum=clamp((g.momentum||0)+(fast?1:-1),0,3);
  }
  g.cleared=true;g.shots=[];g.warnings=[];floorTick(g);
  if(g.boss){
    g.clears++;
    for(const p of g.players){p.hp=p.maxHp;if(p.ghost)revive(g,p)}
    say(g,'Dungeon cleared  •  Full health restored');
  }else say(g,'Room clear  •  Choose a team relic');
  rewards(g);sound(g,'clear');
}
function advance(g,dt) {
  if(!g.cleared)return;
  const team=g.players.filter(p=>!p.inactive);
  g.atExit=team.filter(p=>p.x>=22&&p.y>=4&&p.y<=8).length;
  g.gather=g.atExit===team.length&&team.length?g.gather+dt:0;
  if(g.gather>.3){
    if(++g.room>g.total){g.room=1;g.dungeon++}
    enter(g);sound(g,'door');
  }
}

// A directed navigation field lets Guardians weigh a detour up a ramp against
// climbing, taking a shortcut through a rift, or crossing a damaging tile.
function rampTo(i,t) {
  const d=neighbors.find(a=>a[2]===t.ramp);
  return d?i+d[0]+d[1]*W:-1;
}
function paired(g,q) {return g.portals.find(other=>q.owner===other.owner&&q!==other)}
function route(g,target) {
  const n=W*H, cost=new Float32Array(n).fill(1e5), next=new Int16Array(n).fill(-1);
  const start=location(target),queue=[start];cost[start]=0;
  function relax(a,b,value){
    if(value<cost[a]){cost[a]=value;next[a]=b;queue.push(a)}
  }
  for(let k=0;k<queue.length;k++){
    const b=queue[k],to=g.tiles[b];
    const land=cost[b]+(dangerous(to)?to.dmg*3:to.hazard==='vent'?2:0);
    for(const [dx,dy] of neighbors){
      const a=index(b%W+dx,floor(b/W)+dy),from=g.tiles[a];
      if(!from||from.wall||to.h>from.h+1)continue;
      const jump=to.h>from.h&&rampTo(a,from)!==b;
      relax(a,b,land+(jump?3:1));
    }
    for(const q of g.portals)if(location(q)===b){
      const other=paired(g,q);
      if(other)relax(location(other),b,land+1);
    }
  }
  return next;
}
function jump(g,o) {
  if(o.air>0)return;
  o.air=AIR;o.base=tile(g,o).h;
  if(o.hero)sound(g,'jump');
}
function translate(g,o,dx,dy,auto=false) {
  const bx=o.x,by=o.y;
  for(const [k,amount] of [['x',dx],['y',dy]]){
    if(!amount)continue;
    const from=location(o),old=o[k],n=k==='x'?W:H;
    o[k]=clamp(old+amount,.27,n-.27);
    const dest=location(o);
    if(from===dest)continue;
    const src=g.tiles[from],t=g.tiles[dest];
    if(t.wall){o[k]=old;continue}
    if(t.h>src.h&&rampTo(from,src)!==dest){
      if(auto&&!o.air&&t.h===src.h+1){o[k]=old;jump(g,o);o[k]=old+amount}
      if(!o.air||t.h>o.base+1)o[k]=old;
    }
  }
  const d=hypot(o.x-bx,o.y-by);
  o.walk+=d;o.moving=d>.0001;
  return d;
}
function movement(g,o,vx,vy,dt,auto=false) {
  const t=tile(g,o);
  if(!o.air&&t.hazard==='stream'){vx+=t.dx*2.25;vy+=t.dy*2.25}
  if(!o.air&&t.hazard==='acid'){vx*=.66;vy*=.66}
  const d=translate(g,o,(vx+o.vx)*dt,(vy+o.vy)*dt,auto);
  o.vx*=Math.exp(-9*dt);o.vy*=Math.exp(-9*dt);
  if(abs(o.vx)<.02)o.vx=0;if(abs(o.vy)<.02)o.vy=0;
  limit(o,'rift',dt);
  if(o.riftTile!==location(o))o.riftTile=-1;
  if(!o.boss&&!o.air&&!o.rift&&o.riftTile<0)for(const q of g.portals){
    if(distance(q,o)>.38)continue;
    const other=paired(g,q);
    if(other){
      fx(g,'ring',o,violet,.9);
      o.x=other.x;o.y=other.y;o.rift=.28;o.riftTile=location(other);
      fx(g,'ring',o,cyan,.9);break;
    }
  }
  limit(o,'air',dt);
  o.lift=sin(Math.PI*o.air/AIR);o.z=ground(g,o)+o.lift;
  return d;
}

// Combat uses durable owner IDs. No projectile or status effect retains a
// pointer to an actor, so a saved mid-swing attack resumes at the same angle.
function hurt(g,p,amount,cause,o=null,element=null) {
  if(!present(p)||p.inv>0||p.ball>0||p.dash>0)return;
  const lost=min(p.hp,max(1,round(amount)-floor(g.team.ward)));
  p.hp-=lost;p.stats.taken+=lost;
  p.hurt=.28;p.inv=.92+g.team.aegis;
  if(o){
    const a=angle(o,p);p.vx=cos(a)*6;p.vy=sin(a)*6;
  }
  sound(g,'hurt');text(g,p,'−'+lost,red);fx(g,'burst',p,red);
  if(element==='fire'){p.burn=2.2;p.burnT=1}
  if(element==='acid')coat(g,p,'acid',3.6);
  if(element==='storm')for(const other of g.players){
    if(other!==p&&present(other)&&distance(other,p)<3.2){
      beam(g,p,other,gold);hurt(g,other,1,'Storm arc');
    }
  }
  if(p.hp<=0){
    p.ghost=true;p.killedBy=cause;p.defeat=.8;p.hurt=0;p.actionT=0;
    sound(g,'death');say(g,'P'+(p.id+1)+' fell to '+cause+'  •  Find a Vital Core',3.5);
  }
}
// Keep a short history on the simulation clock. Pauses, saves and guests
// all see the same five seconds, even when several hits land in one frame.
const DPS_WINDOW=5;
export function recentDps(g,p) {
  let sum=0;
  for(const [time,damage] of p.stats.recent||[]){
    if(time>g.time-DPS_WINDOW)sum+=damage;
  }
  return sum/DPS_WINDOW;
}
function recordDamage(g,p,net) {
  const stats=p.stats;
  stats.dealt=scale(stats.dealt+net);
  const recent=stats.recent??=[],last=recent.at(-1);
  if(last?.[0]===g.time)last[1]=scale(last[1]+net);
  else recent.push([g.time,net]);
  stats.peakDps=max(stats.peakDps||0,recentDps(g,p));
}
function hit(g,e,damage,owner,source,mods={},push=0,attackKind='bolt') {
  if(!active(e)||damage<=0)return;
  if(e.boss||e.socketBoss)damage=bossImpact(g,e,damage,owner,source);
  else if(reserve[e.type])damage=reserveImpact(g,e,damage,owner,source,attackKind);
  if(damage<=0)return;
  if(e.type==='sniper'&&e.buddy&&owner>=0&&source!==e){
    const guard=partner(g,e),shooter=g.players[owner];
    if(guard&&!guard.stun&&distance(e,guard)<=3.5&&distance(shooter,guard)<distance(shooter,e)
      &&abs(delta(angle(guard,shooter)-guard.a))<1.1&&abs(delta(angle(e,guard)-angle(e,shooter)))<.85){
      damage*=.35;fx(g,'ring',guard,cyan,.52,.16);
    }
  }
  const a=angle(e,source);
  if(e.shield&&abs(delta(a-e.a))<1.1&&!e.stun&&source!==e) {
    // A frontal strike chips armor, but never makes a solo encounter unwinnable.
    damage*=.2;push=0;fx(g,'ring',e,cyan,.6,.17);
  }
  const net=min(e.hp,scale(damage*(e.acid>0?1.25:1)));
  e.hp=scale(e.hp-net);
  if(owner>=0){
    const p=g.players[owner];
    recordDamage(g,p,net);
    if(e.hp<=0)p.stats.kills++;
  }
  if(push&&!e.boss){
    e.vx=-push*cos(a);e.vy=-push*sin(a);
  }
  sound(g,'hit');fx(g,'burst',e,mods.color||gold,.42,.18);
  if(!e.hurt||e.hp===0||net>=2)text(g,e,scale(net),mods.color||gold);
  e.hurt=.11;
  if(mods.fire&&e.type!=='boss_kiln'){e.burn=max(e.burn,2+mods.fire);e.burnBy=owner}
  if(mods.frost)e.slow=1.5+.8*mods.frost;
  if(mods.poison||mods.acid){e.poison=2+(mods.acid||0);e.poisonBy=owner}
  if(mods.acid)e.acid=2+mods.acid;
  if(mods.stun&&!e.boss&&random(g)<.42)e.stun=.6;
  if(mods.storm){
    const other=nearest(e,g.enemies,3.6,s=>s!==e&&active(s));
    if(other){beam(g,e,other,gold);hit(g,other,damage*.5*mods.storm,owner,e,{color:gold})}
  }
}
function instant(g,p,anim,t=.26) {
  p.action=anim;p.actionT=t;p.actionMax=t;
}
function portal(g,p) {
  const here=location(p),owner=p.id;
  if(g.portals.some(q=>location(q)===here)){say(g,'Move to another tile to place a portal');return false}
  const pair=g.portals.filter(q=>q.owner===owner);
  if(pair.length===2)g.portals.splice(g.portals.indexOf(pair[0]),1);
  const q={...middle(here),owner,slot:pair.length===2?pair[0].slot:pair.length};
  g.portals.push(q);p.riftTile=here;
  fx(g,'ring',q,violet,1.1);text(g,p,pair.length?'Linked':'Rift I',violet);
  return true;
}
function skill(g,p,input) {
  if(p.hero==='armadillo'&&p.ball>0){endRoll(g,p);return}
  if(p.cd>0)return;
  const damage=1+g.team.might;
  switch(p.hero){
    case 'adventurer':
      p.dash=.17;p.dashA=input.x||input.y?atan2(input.y||0,input.x||0):p.a;
      fx(g,'ring',p,mint,.8,.22);break;
    case 'guardian':{
      const to=point(p,p.a,12.3),line={x:p.x,y:p.y,x2:to.x,y2:to.y};
      beam(g,p,to,cyan,.19);
      for(const e of g.enemies)if(lineDist(e,line)<e.r+.22)hit(g,e,2*damage,p.id,p,{color:cyan},4);
      instant(g,p,'cast');break;
    }
    case 'cactus':
      for(let i=0;i<8;i++)beam(g,p,point(p,i*TURN/8,i%2?1.96:1.52),mint,.07);
      fx(g,'ring',p,mint,1.6);
      for(const e of g.enemies){
        const dx=floor(e.x)-floor(p.x),dy=floor(e.y)-floor(p.y);
        if(abs(dx)>1||abs(dy)>1||!active(e))continue;
        hit(g,e,damage,p.id,p,{color:mint});
        if(!e.boss){
          const sx=dx||(!dy?Math.sign(e.x-p.x)||1:0);
          for(let n=0;n<8;n++)translate(g,e,sx/8,dy/8);
          interrupt(g,e);e.stun=.36;
        }
      }
      instant(g,p,'cast');break;
    case 'portal':
      if(!portal(g,p))return;
      instant(g,p,'cast');break;
    case 'armadillo':
      p.ball=2.5;p.actionT=0;fx(g,'burst',p,gold);sound(g,'skill');return;
  }
  p.cd=p.cdMax=bonus(p.hero)/(1+g.team.focus);sound(g,'skill');
}
function endRoll(g,p) {
  p.ball=0;p.cd=p.cdMax=bonus(p.hero)/(1+g.team.focus);
  fx(g,'burst',p,gold);p.inv=max(p.inv,.15);
}
function modsFor(p,w) {
  const m={};
  if(w.mod==='Stunning')m.stun=1;
  if(w.mod==='Burning'||w.type==='ember'||w.type==='meteor')m.fire=1;
  if(w.mod==='Frost'||w.type==='froststaff')m.frost=1;
  if(w.type==='blowgun')m.poison=1;
  if(w.kind==='ranged')for(const id of p.part){
    if(!id)continue;
    const k=find(p,id).type.replace('core_','');
    m[k]=(m[k]||0)+1;
  }
  m.color=m.fire?elements.fire:m.frost?elements.frost:m.acid?elements.acid:m.storm?gold:w.type==='prism'?violet:cyan;
  return m;
}
function swing(g,p,w,dmg,mods) {
  const thrust=['pike','whip'].includes(w.type);
  const span=thrust?0:({ring:TURN,flail:TURN,daggers:1.65,axe:2.7,great:3.25}[w.type]||2.1)*(w.mod==='Sweeping'?1.35:1);
  const duration=min(w.type==='flail'?.49:.29,w.delay*.73/(1+g.team.coil));
  const push=({maul:9,great:5,flail:6}[w.type]||1.7);
  g.swings.push({owner:p.id,type:w.type,dmg,mods,reach:w.reach*(1+g.team.rune),duration,t:0,push,
    a:p.a,span,flip:p.reverse?-1:1,hit:[],color:w.mod?mods.color:gold,r:['flail','maul','axe'].includes(w.type)?.2:.11});
  p.reverse=!p.reverse;
  instant(g,p,thrust?'thrust':'slash',duration);
  sound(g,'slash');
}
function blades(g,dt) {
  for(const s of g.swings){
    const p=g.players[s.owner];
    if(!present(p)||p.ball){s.t=s.duration;continue}
    const old=s.t;
    s.t=min(s.duration,old+dt);
    // Subdivide a fast swing until the tip travels less than a small enemy.
    const n=max(1,Math.ceil((s.span||Math.PI)*s.reach*dt/(s.duration*.22)));
    for(let f=1;f<=n;f++){
      const u=(old+(s.t-old)*f/n)/s.duration;
      const a=s.a+s.flip*s.span*(u-.5);
      const reach=s.reach*(s.span?1:.24+.76*sin(u*Math.PI));
      const start=point(p,a,.14),end=point(p,a,reach);
      s.x=start.x;s.y=start.y;s.x2=end.x;s.y2=end.y;
      reserveSlab(g,s);
      for(const e of g.enemies){
        if(!active(e)||s.hit.includes(e.id)||lineDist(e,s)>s.r+e.r)continue;
        hit(g,e,s.dmg,p.id,p,s.mods,s.push,'blade');
        s.hit.push(e.id);
      }
    }
  }
  g.swings=g.swings.filter(s=>s.t<s.duration);
}
function blast(g,s) {
  fx(g,'ring',s,s.color,s.radius,.33);fx(g,'burst',s,s.color,s.radius*.75);sound(g,'boom');
  if(s.mods.fire)clean(g,s,s.radius);
  for(const e of g.enemies)if(distance(e,s)<=e.r+s.radius)hit(g,e,s.dmg,s.owner,s,s.mods,3.8);
}
function fork(g,s,owner) {
  for(let i=-1;i<=1;i++){
    const a=atan2(s.vy,s.vx)+i*.53;
    g.shots.push({...s,type:'ray',vx:cos(a)*14,vy:sin(a)*14,r:.1,dmg:s.dmg*.68,t:.57,hit:[owner],bounce:0});
  }
}
const spellRail=(type,rail)=>['arc','storm','gust'].includes(type)?1+.15*(rail||0):1;
function fire(g,p,w,dmg,m,a) {
  const type=w.type, wide=w.mod==='Wide'?1.4:1;
  const rail=m.rail||0;
  if(['arc','storm','gust'].includes(type)){
    const gust=type==='gust',storm=type==='storm';
    const range=(gust?4.6:storm?8.75:5.9)*wide*(1+.2*rail);
    const foes=g.enemies.filter(e=>active(e)&&abs(delta(angle(p,e)-a))<(gust?.83:1.05)&&distance(e,p)<range);
    foes.sort((b,c)=>distance(p,b)-distance(p,c));
    let source=p;
    if(gust){
      for(let i=-3;i<=3;i++)beam(g,p,point(p,a+i*.24,range),mint,.06);
      for(let d=0;d<=range;d+=.5)clean(g,point(p,a,d),.7+d*.4);
    }
    const targets=gust?foes.length:3+(w.mod==='Forked'?2:0)+(m.coil||0);
    const done=[];
    for(let i=0;i<targets;i++){
      const e=(gust||storm||!i)?foes[i]:nearest(source,g.enemies,4.1,s=>active(s)&&!done.includes(s));
      if(!e)break;
      done.push(e);
      if(!gust)beam(g,storm?{x:e.x-.5,y:e.y-4}:source,e,gold,.12,type);
      hit(g,e,dmg*spellRail(type,rail),p.id,source,m,gust?20:1.4);
      source=e;
    }
    if(!foes.length&&!gust)beam(g,p,point(p,a,range),gold,.04,type);
    return;
  }
  const speed=({bow:13,blowgun:16,scatter:12,heavybow:18,wand:7.6,disc:11,javelin:12,boom:11,ember:9}[type]||14)*(1+.34*rail);
  const s={owner:p.id,x:p.x,y:p.y,r:.125,vx:cos(a)*speed,vy:sin(a)*speed,dmg,type,mods:m,hit:[],
    bounce:(type==='disc'?3:0)+(m.coil||0)*2,friendly:true,color:m.color,
    pierce:!!rail||['javelin','heavybow','stars','boom','disc'].includes(type),
    t:({scatter:.38,stars:.81,froststaff:.74,wand:2,boom:1.8,disc:1.9}[type]||1.13)};
  if(type==='boom')s.backAt=1.41;
  if(['ember','flask','meteor'].includes(type)){
    s.radius=(type==='meteor'?2.2:1.6)*wide;
    if(type!=='ember'){
      const range=(type==='meteor'?6.4:4.3)*(1+.13*rail);
      const aim=nearest(p,g.enemies,range+.8,e=>active(e)&&abs(delta(angle(p,e)-a))<.26);
      const target=aim||point(p,a,range);
      s.tx=clamp(target.x,.1,W-.1);s.ty=clamp(target.y,.1,H-.1);
      s.t=type==='meteor'?.64:.41;
      if(type==='meteor'){s.x=s.tx;s.y=s.ty-3.4}
      s.vx=(s.tx-s.x)/s.t;s.vy=(s.ty-s.y)/s.t;
      fx(g,'ring',{x:s.tx,y:s.ty},s.color,s.radius,s.t);
    }
  }
  g.shots.push(s);
}
// Previews and attacks use the same volley, damage and cooldown math.
function strike(g,p,w) {
  const delay=w.delay/(1+g.team.coil),damage=w.dmg*(1+g.team.might),m=modsFor(p,w);
  if(w.kind==='melee')return {delay,m,count:1,perShot:damage};
  const base=({scatter:5,froststaff:3,stars:3}[w.type]||1);
  const count=base+(w.mod==='Triple'?2:w.mod==='Twin'?1:0)+(m.split||0)*2;
  const perShot=damage*(.48+.52*base/count);
  return {delay,m,count,perShot};
}
export function weaponDps(g,p,w) {
  const {delay,m,count,perShot}=strike(g,p,w);
  return perShot*spellRail(w.type,m.rail)*count/delay;
}
function attack(g,p,kind) {
  const w=current(p,kind);
  if(!w||p[kind+'T']>0)return;
  const {delay,m,count,perShot}=strike(g,p,w);
  p[kind+'T']=delay;p.last=kind;
  if(kind==='melee'){swing(g,p,w,perShot,m);return}
  const spread=min(.21,1.5/count);
  const a=p.a+(w.type==='repeater'?(random(g)-.5)*.145:0);
  for(let j=0;j<count;j++)fire(g,p,w,perShot,m,a+(j-(count-1)*.5)*spread);
  instant(g,p,['wand','ember','froststaff','storm','meteor','gust','prism','arc'].includes(w.type)?'cast':'shoot');
  sound(g,'shoot');
}
function animate(g,p) {
  const [state,u]=p.defeat>0?['defeat',1-p.defeat/.8]:
    p.ball>0?['ball',p.walk]:p.hurt>0?['hurt',1-p.hurt/.28]:
    p.actionT>0?[p.action,1-p.actionT/p.actionMax]:
    p.air>0?['jump',1-p.air/AIR]:
    p.moving?['walk',p.walk*.75]:['idle',g.time*.92+p.id*.27];
  p.anim=state;p.frame=floor(max(0,u)*4)%4;
}
function heroTick(g,p,u,dt) {
  if(atAltar(g,p)){
    const step=(u.dm||0)+5*(u.dr||0)+Number(!!u.rb)-Number(!!u.lb);
    if(step){
      g.choice=(choiceIndex(g)+step+challenges.length)%challenges.length;
      sound(g,'switch');
    }
    if(u.take){
      const k=challenges[choiceIndex(g)];
      g.challenge=g.challenge===k?null:k;
      say(g,g.challenge?'Next room · '+challengeName(k):'Next room · Random encounter');
      sound(g,'loot');
    }
    u={...u,take:false,skill:false,dm:0,dr:0};
  }
  const x=u.x||0,y=u.y||0,n=max(1,hypot(x,y));
  p.moveX=x/n;p.moveY=y/n;
  for(const key of ['cd','inv','hurt','actionT','defeat','meleeT','rangedT','dash'])limit(p,key,dt);
  if(p.ball>0&&!limit(p,'ball',dt))endRoll(g,p);
  if(u.ax||u.ay)p.a=atan2(u.ay||0,u.ax||0);
  else if(x||y)p.a=atan2(y,x);
  if(u.jump&&p.ball<=0)jump(g,p);
  if(u.skill&&!p.ghost)skill(g,p,u);
  const v=3.93*(1+g.team.boots)*(p.ball>0?1.7:1);
  if(p.dash>0){
    movement(g,p,cos(p.dashA)*14,sin(p.dashA)*14,dt);
    fx(g,'burst',p,mint,.36,.16);
  }else movement(g,p,v*x/n,v*y/n,dt,u.autoJump&&!p.ball);
  if(!p.ghost&&!p.ball){
    if(p.burn>0){
      limit(p,'burn',dt);
      if(!limit(p,'burnT',dt)&&p.hp>1){
        p.hp--;p.stats.taken++;p.burnT=1;text(g,p,'−1',elements.fire);
      }
    }
    const t=tile(g,p);
    if(!p.air&&!g.cleared&&dangerous(t))hurt(g,p,t.dmg,({acid:'Acid pool',vent:'Steam vent',hot:'Hot tile'})[t.hazard]);
    if(!p.ghost){
      cycle(g,p,'melee',u.dm);cycle(g,p,'ranged',u.dr);
      if(u.take)take(g,p);
      if(u.drop)drop(g,p);
      if(u.melee||u.both)attack(g,p,'melee');
      if(u.ranged||u.both)attack(g,p,'ranged');
    }
  }
  animate(g,p);
}

// Guardian behavior is composed from a chassis, an action sequence, an
// optional material and a trait. Mixed Guardians inherit two distinct actions.
// name, health, travel speed, touch damage, action
const reserve={
  reflection:['Reflection',6,1.25,1,''],
  medic:['Medic',4,1.93,0,'shot'],
  echo:['Echo',5,1.4,0,''],
  magnet:['Magnet',6,1.23,0,''],
  burrower:['Burrower',5,1.7,0,''],
  bell:['Bell',5,1.25,0,''],
  mason:['Mason',6,1.2,0,'shot'],
  ferryman:['Ferryman',5,1.4,0,'shot'],
  prism:['Prism',5,1.3,0,''],
  tether:['Tether',5,1.4,1,''],
  beetle:['Beetle',7,1.4,0,''],
  mimic:['Mimic',4,2.25,1,''],
  lantern:['Lantern',5,1.55,0,'shot'],
  conductor:['Conductor',8,1.18,0,'shot'],
  hourglass:['Hourglass',7,1.17,0,''],
  locksmith:['Locksmith',7,1.36,0,'shot'],
  shepherd:['Shepherd',7,1.54,0,'shot'],
  acrobat:['Acrobat',7,1.88,0,''],
  siphon:['Siphon',8,1.35,0,'shot']
};
// An unlock makes a chassis eligible. Its signature move always stays intact.
const unlocks={
  beetle:2,prism:2,mimic:2,reflection:2,
  echo:3,magnet:3,ferryman:3,burrower:3,
  medic:4,mason:4,lantern:4,tether:4,bell:5,
  acrobat:6,hourglass:6,shepherd:7,locksmith:7,conductor:8,siphon:8
};
export const bosses={
  boss:'Colossus',boss_kiln:'Kiln',boss_void:'Void',boss_splitter:'Ultimate Split',
  boss_clockwork:'Clockwork',boss_tide:'Tide',boss_puppet:'Puppet',boss_eclipse:'Eclipse',
  boss_forge:'Forge',boss_choir:'Choir'
};
const bossUnlocks={boss:1,boss_kiln:1,boss_void:2,boss_tide:2,boss_choir:3,boss_puppet:3,
  boss_clockwork:4,boss_eclipse:4,boss_forge:5,boss_splitter:5};
export const guardians={
  corrupted:['Corrupted',4,1.78,1,''],
  ram:['Ram',3,1.33,0,'charge'],
  pulse:['Pulse',6,1.45,0,'pulse'],
  surge:['Surge',6,1.83,1,'pulse'],
  invis:['Invis',4,.72,0,'blink'],
  miner:['Miner',5,1.58,0,'mine'],
  sniper:['Sniper',3,1.12,0,'snipe'],
  spinner:['Spinner',6,.86,1,'nova'],
  shield:['Shield',7,1.09,1,''],
  splitter:['Splitter',6,1.54,1,''],
  repair:['Repair',4,1.85,0,'shot'],
  commander:['Commander',7,1.48,0,'shot'],
  ...reserve
};
// A voluntary, one-room encounter. The altar is always on open ground,
// away from the loot route. Normal drops underfoot still get priority.
const duets={
  magnet:['magnet','boss_kiln','corrupted'],hourglass:['hourglass','boss_void']
};
const trials={
  medic:['medic','ram','corrupted'],lantern:['lantern','surge'],conductor:['conductor','pulse','sniper'],
  magnet:['magnet','corrupted'],mason:['mason','sniper'],shepherd:['shepherd','splitter'],
  bigger:['splitter'],...Object.fromEntries(Object.entries(duets).map(([id,list])=>['duo_'+id,list]))
};
export const challenges=[...Object.keys(reserve),'bigger',...Object.keys(duets).map(k=>'duo_'+k),...Object.keys(bosses).slice(2).reverse()];
export const atAltar=(g,p)=>g.cleared&&present(p)&&!p.ball&&distance(p,{x:1.5,y:2.5})<1.05&&!nearItem(g,p);
export const choiceIndex=g=>Number.isInteger(g.choice)&&challenges[g.choice]?g.choice:0;
export function challengeName(k){
  if(k==='bigger')return 'Giant Splitter';
  if(k.startsWith('duo_'))return trials[k].slice(0,2).map(challengeName).join(' + ');
  return bosses[k]||guardians[k]?.[0]||'Random';
}
// Eligible pairs replace two random slots. Other rooms still roll freely.
const formations=[
  [2,'shield','sniper','Flank the Shield to expose the Sniper'],
  [3,'miner','ram','Watch the mines before the Ram charges'],
  [4,'pulse','invis','Dodge the pulse, then watch the triangle'],
  [5,'repair','surge','Stop the green Repair Guardian from healing allies'],
  [6,'commander','spinner','Stop the Commander before it rallies the squad']
];
const regular=Object.keys(guardians).filter(type=>type!=='repair'&&type!=='commander'&&!reserve[type]);
function partner(g,e) {
  return e.buddy&&g.enemies.find(q=>q.id===e.buddy&&q.hp>0);
}
function durability(g,boss,allies) {
  // Might and Coil multiply. Only scale a fraction of the excess above
  // double output, with diminishing returns and a cap for each depth.
  const depth=g.dungeon-1;
  const excess=clamp((1+g.team.might)*(1+g.team.coil)-2,0,depth*3.5);
  const party=1+max(0,allies-1)*min(1,depth/4)*(boss?.74:.34);
  return party*(boss?Math.sqrt(1+.58*excess):Math.cbrt(1+.34*excess));
}
const traits=['Swift','Armored','Relentless'];
const elementsList=['acid','fire','storm'];
const attackNames={pulse:'Pulse',charge:'Ram',blink:'Phase',snipe:'Snipe',mine:'Mine',nova:'Nova',shot:'Bolt'};
const patternNames={plus:'Siege',line:'Lance',box:'Quake',ring:'Halo'};
function spawn(g,type,o,mode='') {
  const boss=Object.hasOwn(bosses,type),kiln=type==='boss_kiln',mini=mode==='mini';
  const [title,hp,speed,touch,action]=guardians[type]||['',20,1.15,1,'mortar'];
  const scaled=mode!=='fixed'&&!mini;
  const trait=(boss||scaled&&random(g)<.25)?pick(g,traits):'';
  const element=kiln?'fire':scaled&&random(g)<min(.59,g.dungeon*.09+.12)?pick(g,elementsList):null;
  const e={...baseActor(),x:o.x,y:o.y,id:++g.uid,type,element,trait,boss,r:boss?.65:mini?.23:.36,
    burn:0,slow:0,stun:0,acid:0,poison:0,shield:type==='shield',mini,hidden:false,
    actions:action?[action]:[],stage:'track',wait:.53+random(g),cool:0,cast:null,trail:kiln,trailT:0,
    speed:mini?2.25:kiln?1.65:speed,touch,side:pick(g,[1,-1]),aim:0,a:Math.PI,phase:0,hazardT:0};
  let name=title;
  const allies=g.players.filter(p=>!p.inactive).length;
  if(boss){
    name=bosses[type];
    if(kiln||type==='boss'){
      e.pattern=pick(g,Object.keys(patternNames));
      if(!kiln)name=patternNames[e.pattern];
      if(g.dungeon>=3)e.actions.push(pick(g,['shot','pulse']));
    }else{
      e.actions=[];
      if(type==='boss_clockwork'||type==='boss_puppet')e.touch=0;
      if(type==='boss_splitter')e.splits=5;
    }
    e.wait=1+g.enemies.filter(q=>q.boss).length*.85;
  }else if(mode==='hybrid'){
    const a=pick(g,Object.keys(attackNames));
    const b=pick(g,Object.keys(attackNames).filter(k=>k!==a));
    e.actions=[a,b];e.trail=random(g)<.25;e.shield=false;
    name=(e.trail?'Cinder ':'')+attackNames[a]+'-'+attackNames[b];e.hybrid=true;
  }
  e.name=mini?'Splitling':[trait,({acid:'Corroding',storm:'Storm',fire:'Blazing'})[element],name,'Guardian'].filter(Boolean).join(' ');
  const baseHp=mini?2+floor(g.dungeon/2):hp+max(0,g.combat-1)+
    (boss?4*g.dungeon+8*max(0,allies-1):max(0,allies-2))+(trait==='Armored'?boss?6:2:0);
  e.hp=e.maxHp=round(baseHp*durability(g,boss,allies));
  if(boss&&g.boss){
    const count=Math.ceil(g.dungeon/10);
    e.hp=e.maxHp=round(e.hp/Math.sqrt(count));
  }
  e.speed*=1+min(.25,(g.dungeon-1)*.018);
  if(trait==='Swift')e.speed*=1.35;
  if(unlocks[type]>=6){e.elite=true;e.name='Elite '+e.name}
  if(type==='splitter'&&!mini&&mode!=='child'){
    let levels=1;
    if(mode==='giant')levels=3;
    else if(g.dungeon>=4&&random(g)<min(.8,.17+.11*floor((g.dungeon-4)/3))){
      levels=2;
      if(g.dungeon>=9&&random(g)<min(.65,.18+.1*floor((g.dungeon-9)/4)))levels++;
      if(g.dungeon>=16&&random(g)<.35)levels++;
    }
    setSplitSize(e,levels);
  }
  e.z=ground(g,e);
  g.enemies.push(e);
  return e;
}
function encounter(g) {
  const roster=[];
  const pairs=[];
  const pressure=g.momentum||0;
  function addPair(choices,elite=false) {
    const fresh=choices.filter(([,lead])=>lead!==g.lastFormation);
    const squad=pick(g,fresh.length?fresh:choices);
    const [,lead,wing]=squad;
    pairs.push({i:roster.length,squad,elite});
    roster.push([lead],[wing]);
    g.lastFormation=lead;
  }
  const eligible=formations.filter(([depth])=>g.dungeon>=depth);
  const chance=min(.82,.31+.055*(g.dungeon-2)+.055*pressure);
  const extra=max(0,g.players.filter(p=>!p.inactive).length-2);
  const chosen=challenges.includes(g.challenge)?g.challenge:null;
  delete g.challenge;
  if(chosen){
    const group=trials[chosen]||[chosen];
    for(const type of group)roster.push([type,chosen==='bigger'?'giant':'fixed']);
    if(!g.boss)g.title=challengeName(chosen)+' Trial';
    say(g,'Altar · '+challengeName(chosen));
  }
  if(g.boss){
    const pool=Object.keys(bosses).filter(k=>g.dungeon>=bossUnlocks[k]);
    for(let i=roster.filter(([type])=>bosses[type]).length;i<Math.ceil(g.dungeon/10);i++){
      const unused=pool.filter(type=>!roster.some(([key])=>key===type));
      roster.push([pick(g,unused.length?unused:pool)]);
    }
  }
  // A handpicked trial replaces the usual escorts for just this room.
  if(!chosen&&g.boss) {
    if(g.dungeon>=4&&random(g)<chance*.55)addPair(eligible);
    const escorts=['ram','corrupted','ram',...Object.keys(reserve).filter(k=>unlocks[k]+1<=g.dungeon)];
    while(roster.length<min(4,g.dungeon))roster.push([pick(g,escorts)]);
  }else if(!chosen&&g.dungeon===1&&g.room===2) {
    roster.push(['corrupted','fixed'],['ram','fixed']);
  }else if(!chosen){
    if(g.dungeon===1)roster.push(['pulse','fixed']);
    const count=min(7,2+floor((g.dungeon-1)*.72)+floor((g.room-1)/3));
    if(eligible.length&&random(g)<chance){
      const elite=g.dungeon>=8&&random(g)<min(.62,.24+.02*(g.dungeon-8)+.05*pressure);
      addPair(eligible,elite);
      if(elite)addPair(eligible.filter(([,lead])=>lead!==g.lastFormation));
    }
    const available=Object.keys(reserve).filter(k=>unlocks[k]<=g.dungeon);
    for(let n=roster.length;n<count;n++){
      const unused=k=>!roster.some(([a])=>k===a);
      const fresh=available.filter(unused);
      if(fresh.length&&random(g)<.61)roster.push([pick(g,fresh)]);
      else roster.push([pick(g,regular.filter(unused)),g.dungeon>=2&&random(g)<.24?'hybrid':'']);
    }
  }
  if(!chosen)for(let n=0;n<extra;n++)roster.push([pick(g,['corrupted','ram','invis'])]);
  const cells=g.tiles.flatMap((t,i)=>!t.wall&&!t.hazard&&!t.ramp&&i%W>=12&&i%W<22?[middle(i)]:[]);
  for(const [i,[type,mode]] of roster.entries()){
    let candidates=cells.filter(q=>g.enemies.every(e=>distance(e,q)>=2.25));
    if(!candidates.length)candidates=cells.filter(q=>g.enemies.every(e=>distance(e,q)>=1));
    if(!candidates.length)candidates=cells;
    const duo=pairs.find(pair=>pair.i+1===i);
    if(duo){
      const first=g.enemies[duo.i];
      const close=candidates.filter(q=>distance(q,first)<=3.45);
      if(close.length)candidates=close;
      if(type==='sniper'){
        const behind=candidates.filter(q=>q.x>first.x);
        if(behind.length)candidates=behind;
      }
    }
    if(bosses[type]){
      const open=candidates.filter(q=>q.y>=3&&q.y<=9&&q.x>=13&&q.x<=21&&!tile(g,q).h);
      if(open.length)candidates=open;
    }
    spawn(g,type,!i&&bosses[type]?{x:17.5,y:5.5}:pick(g,candidates),mode);
  }
  for(const {i,squad,elite} of pairs){
    const lead=g.enemies[i],wing=g.enemies[i+1];
    lead.buddy=wing.id;wing.buddy=lead.id;
    wing.wait=lead.wait+(wing.type==='invis'?1.15:.65);
    if(elite){
      for(const q of [lead,wing]){
        q.elite=true;q.element??=pick(g,elementsList);
        q.name='Elite '+q.name;
      }
      wing.actions.push(pick(g,['shot','nova','pulse'].filter(k=>!wing.actions.includes(k))));
    }
    if(!g.boss&&i===0)say(g,elite?'Elite squad · '+squad[3]:squad[3],3.5);
  }
}
function setSplitSize(e,levels){
  e.splits=levels;
  if(levels<2)return;
  e.r=.36+.07*(levels-1);
  e.speed/=1+.22*(levels-1);
  e.name=['','','Large','Giant','Titan'][levels]+' Splitter Guardian';
}
function split(g,e){
  const remaining=(e.splits??1)-1;
  for(const side of [-1,1]){
    const child=spawn(g,'splitter',e,remaining?'child':'mini');
    setSplitSize(child,remaining);
    // Divide the health budget through the tree. Even a five-split boss
    // can produce 32 final bodies without giving them 32 bosses' health.
    if(remaining||e.descendant){
      child.descendant=true;
      child.hp=child.maxHp=max(1,round(e.maxHp*.39));
    }
    child.element=null;child.trait='';
    if(remaining===1)child.name='Splitter Guardian';
    const a=e.a+side*Math.PI/2;
    child.a=a;child.vx=cos(a)*7;child.vy=sin(a)*7;
    child.stun=.3;
  }
}
function dead(g) {
  clearBossSockets(g);
  const fallen=g.enemies.filter(e=>e.hp<=0);
  if(!fallen.length)return;
  g.enemies=g.enemies.filter(e=>e.hp>0);
  for(const e of fallen){
    g.kills++;
    interrupt(g,e);
    fx(g,'burst',e,e.boss?gold:red,e.boss?2:.9,.45);
    if(e.boss)g.bossKills=(g.bossKills??g.clears)+1;
    if(e.type==='boss_splitter'||e.type==='splitter'&&!e.mini)split(g,e);
    if(e.element&&(e.boss||random(g)<.58))place(g,part(g,'core_'+e.element),e.x,e.y);
  }
  if(!g.enemies.length)clear(g);
}
function interrupt(g,e){
  g.warnings=g.warnings.filter(w=>w.owner!==e.id);
  g.shots=g.shots.filter(s=>s.type!=='mortar'||s.owner!==e.id);
  e.stage='track';e.cast=null;e.wait=1.25;e.hidden=false;
}
const dangerColor=e=>elements[e.element]||red;
const damageAt=(g,base)=>base+floor((g.dungeon-1)/2);
function enemyHit(g,e,p,base,source=e) {
  hurt(g,p,damageAt(g,base),e.name,source,e.element);
}
function pulse(g,e,o,r,d) {
  for(const p of g.players)if(distance(p,o)<=r+.1)enemyHit(g,e,p,d,o);
  if(e.element==='acid'){
    for(const [x,y] of neighbors)coat(g,{x:o.x+x,y:o.y+y},'acid',4);
    coat(g,o,'acid',4);
  }
  fx(g,'ring',o,dangerColor(e),r,.37);sound(g,'boom');
}
function enemyBolt(g,e,a,speed,dmg) {
  g.shots.push({type:'bolt',x:e.x,y:e.y,vx:cos(a)*speed,vy:sin(a)*speed,r:.145,color:dangerColor(e),
    friendly:false,owner:e.id,t:3.15,name:e.name,element:e.element,dmg:damageAt(g,dmg)});
}
function pattern(g,e,p) {
  const l=[];
  if(e.pattern==='line'){
    const horizontal=abs(p.x-e.x)>abs(p.y-e.y);
    for(let d=-2;d<=2;d++)l.push(horizontal?[d,0]:[0,d]);
  }else{
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      if(e.pattern==='plus'&&dx&&dy)continue;
      if(e.pattern==='ring'&&!dx&&!dy)continue;
      l.push([dx,dy]);
    }
  }
  const mx=e.pattern==='line'&&l[0][0]!==0?2:1,my=e.pattern==='line'&&l[0][1]!==0?2:1;
  const center={x:clamp(floor(p.x),mx,W-mx-1)+.5,y:clamp(floor(p.y),my,H-my-1)+.5};
  return {center,cells:l.map(([x,y])=>({x:center.x+x,y:center.y+y}))};
}
const attacks={
  charge:[6.8,.76,2.35],pulse:[2.18,.92,2.4],shot:[9,.55,1.7],snipe:[12,1.05,2.85],
  blink:[30,1.65,2.8],mine:[30,.52,2.4],nova:[8,.8,2.8],mortar:[30,1.42,1.35],
  repair:[6,1.05,3.25],rally:[6,.92,4.2]
};
const supportable=(e,q)=>q!==e&&active(q)&&!q.boss&&!q.socketBoss&&q.type!=='repair'&&q.type!=='commander'&&q.type!=='medic';
function support(g,e){
  if(e.type!=='repair'&&e.type!=='commander')return false;
  const medic=e.type==='repair';
  const ally=nearest(e,g.enemies,attacks[medic?'repair':'rally'][0],q=>supportable(e,q)&&(medic?q.hp<q.maxHp:!q.rally));
  if(!ally)return false;
  cast(g,e,ally,medic?'repair':'rally');
  return true;
}
function cast(g,e,p,action) {
  const duration=attacks[action][1]*(e.trait==='Relentless'?.85:1);
  const c={action,duration,t:duration,x:e.x,y:e.y,a:angle(e,p)};
  const mate=partner(g,e);
  // Lead a moving target once. The warning stays fixed and can be dodged.
  if(mate&&(action==='snipe'||action==='charge')){
    c.a=angle(e,{x:p.x+(p.moveX||0)*1.2,y:p.y+(p.moveY||0)*1.2});
  }
  e.stage='wind';e.a=c.a;e.cast=c;e.moving=false;
  e.vx=0;e.vy=0;
  const warn=(kind,at,r,end=null,color=dangerColor(e))=>{
    const w={owner:e.id,kind,color,x:at.x,y:at.y,r,t:duration,duration};
    if(end){w.x2=end.x;w.y2=end.y}
    g.warnings.push(w);
  };
  const factor=e.element==='fire'?1.3:1;
  switch(action){
    case 'repair': c.target=p.id;break;
    case 'rally': c.radius=attacks.rally[0];break;
    case 'charge':case 'snipe':case 'shot':
      warn('line',e,action==='charge'?.37:.14,point(e,c.a,action==='charge'?7:13));break;
    case 'nova':
      c.a=e.phase*TURN/16;
      for(let i=0;i<8;i++)warn('line',e,.12,point(e,c.a+i*TURN/8,1.65));break;
    case 'pulse':
      c.radius=2.53*factor;warn('circle',e,c.radius);break;
    case 'mine':
      if(mate){
        // Cut off one side of the Ram's lane. Keep the other side open.
        const a=angle(mate,p);
        for(const s of [e.side,-e.side]){
          const q=point(p,a+s*Math.PI/2,1.85),t=tile(g,q);
          if(!t||t.wall||t.hazard||t.ramp)continue;
          if(g.players.some(h=>present(h)&&distance(h,q)<1.35))continue;
          c.x=q.x;c.y=q.y;e.side=-s;break;
        }
      }
      warn('circle',c,.73);break;
    case 'blink':{
      const flank=mate?point(p,angle(mate,p)+e.side*.72,2.15):p;
      c.x=clamp(flank.x,3,W-3);c.y=clamp(flank.y,3,H-3);c.radius=2.4*factor;c.hops=0;
      const last=e.corner??-1;
      e.corner=pick(g,[0,1,2].filter(n=>n!==last));
      const side=pick(g,[-1,1]);
      c.points=[-2,-1,0].map(i=>{
        const q=point(c,-Math.PI/2+(e.corner+side*i)*TURN/3,2.55);
        return tile(g,q).wall?socketPoint(g,e,q):q;
      });
      warn('circle',c,c.radius,null,violet);
      for(let i=0;i<3;i++)warn('line',c.points[i],.035,c.points[(i+1)%3],violet);
      break;
    }
    case 'mortar':{
      const {center,cells}=pattern(g,e,p);
      c.cells=cells;
      for(const cell of cells)warn('tile',cell,.5);
      g.shots.push({x:e.x,y:e.y,owner:e.id,type:'mortar',color:dangerColor(e),friendly:false,r:.22,
        vx:(center.x-e.x)/duration,vy:(center.y-e.y)/duration,t:duration});
      break;
    }
  }
  sound(g,'warn');
}
function finishCast(g,e) {
  const c=e.cast;
  e.stage='rest';e.cool=.48;
  e.wait=attacks[c.action][2]*(e.trait==='Relentless'?.67:1);
  e.phase++;
  switch(c.action){
    case 'repair':{
      const ally=g.enemies.find(q=>q.id===c.target);
      if(ally&&supportable(e,ally)&&distance(e,ally)<=attacks.repair[0]){
        const gain=min(scale(ally.maxHp-ally.hp),max(1,round(ally.maxHp*.16)));
        if(gain>0){
          ally.hp=scale(ally.hp+gain);
          text(g,ally,'+'+gain,mint);fx(g,'ring',ally,mint,.75);
        }
      }
      break;
    }
    case 'rally':
      for(const q of g.enemies)if(supportable(e,q)&&distance(e,q)<=c.radius){
        q.rally=3.2;fx(g,'ring',q,gold,.54);
      }
      break;
    case 'charge':
      e.stage='charge';e.cool=.58;e.a=c.a;break;
    case 'snipe':case 'shot':
      enemyBolt(g,e,c.a,c.action==='snipe'?15:6.6,2);break;
    case 'nova':
      for(let i=0;i<8;i++)enemyBolt(g,e,c.a+i*TURN/8,4,1);
      break;
    case 'pulse':
      pulse(g,e,e,c.radius,4);e.cool=.8;break;
    case 'blink':
      pulse(g,e,c,c.radius,2);e.cool=1.05;e.hidden=false;break;
    case 'mine':
      if(g.shots.filter(s=>s.type==='mine'&&s.owner===e.id).length<3){
        g.shots.push({type:'mine',x:c.x,y:c.y,r:.23,vx:0,vy:0,color:dangerColor(e),friendly:false,
          owner:e.id,t:12,arm:.9,fuse:0,dmg:damageAt(g,2),element:e.element,name:e.name});
      }
      break;
    case 'mortar':
      for(const p of g.players)if(c.cells.some(t=>location(t)===location(p)))enemyHit(g,e,p,4);
      for(const q of c.cells){
        fx(g,'burst',q,dangerColor(e),.67,.32);
        if(e.element==='acid')coat(g,q,'acid',3.6);
      }
      sound(g,'boom');e.side*=-1;break;
  }
  e.cast=null;
}
function wind(g,e,dt) {
  const c=e.cast;
  if(e.stun&&(c.action==='repair'||c.action==='rally')){interrupt(g,e);return}
  c.t-=dt;
  if(c.action==='blink'){
    const fraction=1-c.t/c.duration;
    if(c.hops<3&&fraction>=c.hops*.29){
      const q=c.points[c.hops++];
      fx(g,'burst',e,violet,.7);
      e.x=q.x;e.y=q.y;e.z=ground(g,e);fx(g,'ring',e,violet,.65);
    }
    e.hidden=fraction<.7&&(fraction%.29)<.125;
  }
  if(c.t<=0)finishCast(g,e);
}
function trace(g,e,target,routes) {
  if(distance(e,target)<1.15)return angle(e,target);
  const path=routes[target.id]??=route(g,target);
  const next=path[location(e)];
  if(next===-1)return angle(e,target);
  const q=middle(next);
  if(distance(e,q)>2)return angle(e,middle(location(e)));
  return angle(e,q);
}
function pursue(g,e,p,routes,dt) {
  const d=distance(e,p),a=angle(e,p);
  const mate=partner(g,e);
  if(!e.wait&&!e.air&&support(g,e))return;
  let action='';
  for(let i=0;i<e.actions.length;i++){
    const act=e.actions[(e.phase+i)%e.actions.length];
    if(d<=attacks[act][0]){action=act;break}
  }
  // Allow a beat between attacks from a linked pair. A mine is laid
  // before the charge and the triangle follows the Pulse's warning.
  const busy=mate?.stage==='wind'||mate?.stage==='charge';
  const setup=mate&&(action==='mine'&&distance(mate,p)>8||
    action==='charge'&&mate.phase===0||action==='blink'&&mate.phase===0&&g.roomTime<4);
  if(!e.wait&&action&&e.air<=0&&!busy&&!setup){cast(g,e,p,action);return}
  let pace=e.speed*(e.slow?.48:1)*(e.rally?1.3:1);
  let goal=p;
  if(mate&&e.type==='shield'&&d>1.25){
    const intercept=point(mate,angle(mate,p),min(1.75,distance(mate,p)*.65));
    if(tile(g,intercept)&&!tile(g,intercept).wall){
      goal={...intercept,id:'guard'+e.id};
      pace*=distance(e,goal)<.28?0:1.55;
    }
  }else if(mate&&(e.type==='repair'||e.type==='commander')&&distance(e,mate)>4.5){
    goal={x:mate.x,y:mate.y,id:'escort'+e.id};
  }
  let heading=trace(g,e,goal,routes);
  if(e.boss)heading=a+e.side*1.14;
  if(e.type==='sniper'&&d<5||e.type==='miner'&&d<2)heading+=Math.PI*.8*e.side;
  if(mate&&e.type==='sniper'&&d>=5&&d<=9&&distance(e,mate)<3)pace=0;
  if(mate&&(e.type==='repair'||e.type==='commander')&&d<3.2)heading=a+Math.PI*.84*e.side;
  if(mate&&e.type==='invis'&&d>2)heading+=e.side*.72;
  if(mate&&e.hp<e.maxHp*.32&&d<2.4&&!e.shield)heading=a+Math.PI*.83*e.side;
  if(e.shield){
    e.a+=clamp(delta(a-e.a),-1.65*dt,1.65*dt);
  }else e.a=a;
  if(e.trail&&!e.trailT){coat(g,e,'hot',3);e.trailT=.36}
  const moved=movement(g,e,cos(heading)*pace,sin(heading)*pace,dt,true);
  if(moved<.001&&pace&&(e.boss||mate))e.side*=-1;
}
// Guardian specialties

// Each specialty owns only plain data on its Guardian. A running encounter
// can be saved, streamed or resumed in the middle of a windup.
const squadAlly=(e,q)=>active(q)&&q!==e&&!q.socketBoss;
function squadMark(g,e,o,r,d,color=gold,kind='circle',end=null){
  const w={owner:e.id,x:o.x,y:o.y,kind,color,t:d,duration:d,r};
  if(end)Object.assign(w,{x2:end.x,y2:end.y});
  g.warnings.push(w);sound(g,'warn');
}
function squadWall(g,e,p){
  const vertical=abs(e.x-p.x)>abs(e.y-p.y),mid=point(p,angle(p,e),min(2,distance(e,p)/2));
  const row=[];
  for(let n=-2;n<=2;n++){
    const i=index(mid.x+(vertical?0:n),mid.y+(vertical?n:0)),t=g.tiles[i];
    if(t&&!t.wall&&!t.ramp&&!t.hazard&&!t.h&&!t.barricade)row.push(i);
  }
  return row;
}
function reserveBreak(g,t,struck){
  if(!struck||!t.barricade?.cracked)return;
  const id=t.barricade.owner;
  g.tiles.forEach((q,i)=>{
    if(q.barricade?.owner===id){
      q.h--;delete q.barricade;fx(g,'burst',middle(i),gold);
    }
  });
}
function reserveSlab(g,s){
  if(!g.cracked?.length)return;
  for(const i of g.cracked){
    if(g.tiles[i]?.barricade?.cracked&&lineDist(middle(i),s)<=s.r+.54)reserveBreak(g,g.tiles[i],true);
  }
}
function reserveFloor(g){
  if(!g.cracked?.length)return;
  g.cracked=g.cracked.filter(i=>g.tiles[i]?.barricade?.cracked);
  for(const i of g.cracked){
    const t=g.tiles[i],b=t.barricade;
    if(b&&(b.until<=g.time||g.cleared||!g.enemies.some(q=>q.id===b.owner)))reserveBreak(g,t,true);
  }
}
function squadBlocked(g,e,p){
  const a=angle(e,p),d=distance(e,p);
  for(let n=.18;n<d;n+=.18){
    const t=tile(g,point(e,a,n));
    if(t?.wall||t?.barricade)return true;
  }
  return false;
}
function reserveImpact(g,e,damage,owner,source,kind){
  if(owner<0||source===e||e.socketBoss)return damage;
  switch(e.type){
    case 'bell':
      if(e.chimes){e.chimes=0;e.wait=2.4;text(g,e,'Silenced',gold)}
      break;
    case 'mimic':
      if(!e.exposed){e.exposed=true;e.disguised=false;e.stun=.7;fx(g,'ring',e,violet,1)}
      break;
    case 'prism':
      if(e.fan!=null)e.fan+=sin(angle(e,source)-e.fan)<0?.48:-.48;
      break;
    case 'beetle':if(e.flipped)return damage*2.3;break;
    case 'locksmith':return damage*(e.unlocked?1.4:.34);
    case 'siphon':{
      if(e.kind&&kind!==e.kind){
        e.charge=0;e.vent=0;e.kind=kind;fx(g,'ring',e,mint,.82);return damage*1.45;
      }
      e.kind=kind;
      if(!e.vent){
        e.charge=(e.charge||0)+1;
        if(e.charge===4){e.vent=.85;sound(g,'warn')}
      }
      return damage*(e.charge>1?.64:1);
    }
  }
  return damage;
}
function squadEcho(g,e,p,dt){
  // Sixteen samples span three seconds. A break in the trace (e.g. a
  // portal jump) moves the ghost instantly instead of cutting across walls.
  if(e.replay){
    const i=floor(e.replay*5),a=e.prints[i],b=e.prints[i+1];
    if(!b){e.replay=0;e.prints=[];e.sample=0;return}
    const f=distance(a,b)>2?0:e.replay*5-i;
    const q=e.echoAt={x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y)};
    for(const h of g.players)if(!h.air&&distance(h,q)<.6)enemyHit(g,e,h,2,q);
    e.replay+=dt;
  }else if(!limit(e,'sample',dt)){
    if(e.traced!==p.id){e.traced=p.id;e.prints=[]}
    e.prints.push({x:p.x,y:p.y});e.sample=.2-1e-8;
    if(e.prints.length===16){e.replay=.001;sound(g,'warn')}
  }
}
function squadMedic(g,e,dt){
  if(!e.orb){
    if(limit(e,'healT',dt))return;
    const q=nearest(e,g.enemies,8,h=>squadAlly(e,h)&&h.type!=='medic'&&h.type!=='repair'&&h.hp<h.maxHp);
    if(!q)return;
    e.orb={x:e.x,y:e.y,to:q.id,t:2.6};e.healT=3.5;sound(g,'warn');
  }
  const o=e.orb,q=g.enemies.find(h=>h.id===o.to);
  if(!q||!active(q)||!limit(o,'t',dt)){e.orb=null;return}
  Object.assign(o,point(o,angle(o,q),dt*4.3));
  if(nearest(o,g.players,.44,present)||tile(g,o)?.wall||tile(g,o)?.barricade){
    fx(g,'burst',o,mint);e.orb=null;
  }else if(distance(o,q)<q.r+.11){
    const n=min(scale(q.maxHp-q.hp),max(1,round(q.maxHp*(q.boss?.045:.17))));
    q.hp=scale(q.hp+n);text(g,q,'+'+n,mint);fx(g,'ring',q,mint,.84);e.orb=null;
  }
}
function squadCircuit(g,e,dt){
  if(e.circuit){
    const a=e.circuit.map(id=>g.enemies.find(q=>q.id===id&&active(q)));
    if(a.some(q=>!q)||!limit(e,'cycleT',dt)){e.circuit=null;e.resetT=2;return}
    const n=2-floor(e.cycleT/1.4),u=a[n],v=a[(n+1)%3];
    if(u&&e.cycleT%1.4<.45){
      const s={x:u.x,y:u.y,x2:v.x,y2:v.y};
      for(const h of g.players)if(!h.air&&lineDist(h,s)<.36)enemyHit(g,e,h,2,u);
    }
  }else if(!limit(e,'resetT',dt)){
    const others=g.enemies.filter(q=>squadAlly(e,q)&&distance(e,q)<10);
    if(others.length>=2){e.circuit=[e.id,others[0].id,others[1].id];e.cycleT=4.2;sound(g,'warn')}
  }
}
function squadTether(g,e,p,dt){
  if(!e.cable){
    if(e.wait||distance(e,p)>6||squadBlocked(g,e,p))return;
    e.cable={id:p.id,length:distance(e,p),t:3.6};sound(g,'warn');
  }
  const c=e.cable,h=g.players[c.id];
  if(!h||!present(h)||!limit(c,'t',dt)||squadBlocked(g,e,h)){
    if(c.t)e.stun=.85;
    e.wait=2.5;e.cable=null;fx(g,'burst',e,violet);return;
  }
  c.length=max(.46,c.length-1.85*dt);
  if(distance(h,e)>c.length&&!h.air&&!h.dash){
    const a=angle(h,e);
    translate(g,h,cos(a)*dt*3.3,sin(a)*dt*3.3);
  }
}
function squadFlock(g,e,dt){
  if(!e.flock){
    if(limit(e,'whistle',dt))return;
    const flock=g.enemies.filter(q=>q.mini&&q.type==='splitter'&&squadAlly(e,q)&&distance(e,q)<6).slice(0,7);
    if(!flock.length)return;
    e.flock=flock.map(q=>q.id);e.herdT=1.65;sound(g,'warn');
  }
  limit(e,'herdT',dt);
  e.flock.forEach((id,i)=>{
    const q=g.enemies.find(q=>q.id===id&&active(q));
    if(!q)return;
    const a=TURN*i/e.flock.length,gather=point(e,a,1.65);
    if(e.herdT){
      q.vx=clamp((gather.x-q.x)*6,-6,6);q.vy=clamp((gather.y-q.y)*6,-6,6);
    }else{q.launch=.52;q.a=a}
  });
  if(!e.herdT){e.flock=null;e.whistle=3}
}
function reserveTick(g,e,p,dt,routes){
  if(e.socketBoss||e.stun)return false;
  if(e.launch){
    limit(e,'launch',dt);movement(g,e,cos(e.a)*8,sin(e.a)*8,dt);return true;
  }
  // These support actions can coexist with standard attacks and movement.
  switch(e.type){
    case 'medic':squadMedic(g,e,dt);return false;
    case 'conductor':squadCircuit(g,e,dt);return false;
    case 'tether':squadTether(g,e,p,dt);return false;
    case 'shepherd':squadFlock(g,e,dt);return false;
    case 'echo':squadEcho(g,e,p,dt);return false;
    case 'siphon':
      if(e.vent&&!limit(e,'vent',dt)){pulse(g,e,e,2.6,2);e.charge=0}
      return false;
    case 'lantern':
      for(const q of g.enemies)if(squadAlly(e,q)&&distance(q,e)<=3.1)q.rally=max(q.rally||0,.12);
      return false;
    case 'locksmith':
      if(!e.unlocked){
        e.keyAngle=(e.keyAngle||0)+dt;
        e.key=point(e,e.keyAngle,2.15);
        if(!tile(g,e.key)||tile(g,e.key).wall)e.key=point(e,e.keyAngle+Math.PI,1.12);
        if(!tile(g,e.key)||tile(g,e.key).wall)e.key=middle(location(e));
        if(nearest(e.key,g.players,.58,present)){e.unlocked=true;e.stun=1;text(g,e,'Unlocked',gold)}
      }
      return false;
    case 'ferryman':
      if(!limit(e,'riverT',dt)){
        if(e.stream!=null){
          for(let i=e.stream;i<W*H;i+=W){
            const t=g.tiles[i];if(t.hazard==='stream'){t.dx*=-1;t.dy*=-1;fx(g,'burst',middle(i),cyan)}
          }
          e.stream=null;e.riverT=3.25;
        }else{
          const streams=g.tiles.flatMap((t,i)=>t.hazard==='stream'?[i%W]:[]);
          if(streams.length){e.stream=streams.sort((a,b)=>abs(a+.5-p.x)-abs(b+.5-p.x))[0];sound(g,'warn')}
          e.riverT=1;
        }
      }
      return false;
    case 'mason':
      if(!limit(e,'buildT',dt)){
        if(e.row){
          const row=e.row.filter(i=>!g.tiles[i].barricade&&!g.tiles[i].hazard);
          row.forEach((i,n)=>{
            const t=g.tiles[i];t.h++;
            t.barricade={owner:e.id,cracked:n===0,until:g.time+3.5};
            if(!n)(g.cracked??=[]).push(i);
          });
          e.row=null;e.buildT=4.3;
        }else{
          e.row=squadWall(g,e,p);e.buildT=.88;
          for(const i of e.row)squadMark(g,e,middle(i),.5,e.buildT,gold,'tile');
        }
      }
      return false;
    case 'reflection':case 'mimic':case 'magnet':case 'beetle':case 'burrower':
    case 'bell':case 'prism':case 'hourglass':case 'acrobat':break;
    default:return false;
  }
  if(e.stage!=='track')return false;
  const d=distance(e,p),a=angle(e,p);
  const hold=()=>{movement(g,e,0,0,dt);return true};
  switch(e.type){
    case 'reflection':{
      const heading=trace(g,e,p,routes),v=e.speed*(e.slow?.48:1)*(e.rally?1.3:1);
      e.a=e.facing=e.a+clamp(delta(a-e.a),-dt*1.65,dt*1.65);
      movement(g,e,v*cos(heading),v*sin(heading),dt,true);return true;
    }
    case 'mimic':
      if(e.exposed)return false;
      if(d>2.3&&g.roomTime<11){e.disguised=true;return hold()}
      e.disguised=false;e.exposed=true;e.speed*=1.65;fx(g,'ring',e,violet,1.2);sound(g,'warn');return false;
    case 'bell':
      if(!e.statues){
        e.statues=[0,1,2].map(i=>{
          const q=point(e,TURN*i/3,2);return tile(g,q)&&!tile(g,q).wall?q:middle(location(e));
        });
      }
      if(e.struck>=3){
        if(!e.wait)cast(g,e,p,'shot');else return false;
      }else if(!e.wait){
        e.chimes=(e.chimes||0)+1;e.wait=.72;fx(g,'ring',e,gold,1.8,.55);sound(g,'warn');
        if(e.chimes===3){
          e.chimes=0;e.wait=2.5;e.struck=(e.struck||0)+1;
          const q=spawn(g,'corrupted',e.statues[e.struck-1],'mini');q.name='Awakened statue';q.speed*=.8;
        }
      }
      return true;
    case 'magnet':
      if(!e.pull&&!e.wait&&d<6.2){e.pull=2.3;squadMark(g,e,e,5.8,.85,cyan)}
      if(!e.pull)return false;
      if(limit(e,'pull',dt)<1.45){
        for(const q of [...g.players,...g.enemies]){
          if((q.hero?!present(q):!squadAlly(e,q))||q.air||q.dash||distance(e,q)>5.8)continue;
          const dir=angle(q,e),v=min(distance(e,q),dt*3.15);
          translate(g,q,v*cos(dir),v*sin(dir));
        }
        if(!e.pull){pulse(g,e,e,1.55,2);e.wait=3}
      }
      return hold();
    case 'beetle':
      if(e.flipped){limit(e,'flipped',dt);return hold()}
      if(e.rolling){
        const moved=movement(g,e,cos(e.a)*10,sin(e.a)*10,dt);
        for(const q of g.players)if(distance(q,e)<.64&&!q.air)enemyHit(g,e,q,2);
        if(moved<dt*7||!limit(e,'rolling',dt)){
          e.rolling=0;e.flipped=1.65;e.wait=2.2;fx(g,'ring',e,gold,1.2);
        }
        return true;
      }
      if(e.windT){if(!limit(e,'windT',dt))e.rolling=1.9;return hold()}
      if(e.wait||d>9)return false;
      e.a=a;e.windT=.82;squadMark(g,e,e,.31,e.windT,red,'line',point(e,a,10));return hold();
    case 'burrower':
      if(!e.dig&&!e.wait){e.dig=1.8;e.fin={x:p.x,y:p.y};sound(g,'warn')}
      if(!e.dig)return false;
      if(limit(e,'dig',dt)>.67){
        e.fin.x=p.x;e.fin.y=p.y;
      }else if(!e.locked){e.locked=true;squadMark(g,e,e.fin,1.12,.67,red)}
      if(!e.dig){
        if(!tile(g,e.fin).wall){e.x=e.fin.x;e.y=e.fin.y}
        for(const h of g.players)if(!h.air&&distance(h,e.fin)<=1.12)enemyHit(g,e,h,2);
        fx(g,'burst',e.fin,gold,1.15);e.wait=2.65;e.locked=false;
      }
      return hold();
    case 'prism':
      if(e.fan==null){
        if(e.wait||d>10)return false;
        e.fan=a;e.windT=1.17;sound(g,'warn');
      }else if(!limit(e,'windT',dt)){
        for(const offset of [-.44,0,.44])enemyBolt(g,e,e.fan+offset,7,2);
        e.fan=null;e.wait=1.8;
      }
      e.a=e.fan??a;return hold();
    case 'hourglass':
      if(!e.freeze&&!e.wait&&d<11){
        e.freeze=1.7;sound(g,'warn');
        for(let i=-2;i<=2;i++){
          enemyBolt(g,e,a+i*.38,4,1);
          const s=g.shots.at(-1);s.color=gold;s.t+=1.5;
        }
      }
      if(!e.freeze)return false;
      limit(e,'freeze',dt);
      for(const s of g.shots)if(s.owner===e.id&&s.type==='bolt'){
        if(!e.freeze&&s.frozen){
          s.vx=cos(s.heading)*7;s.vy=sin(s.heading)*7;s.frozen=false;s.color=red;
        }else if(e.freeze&&e.freeze<1.25&&!s.frozen){
          s.heading=atan2(s.vy,s.vx);s.vx=0;s.vy=0;s.frozen=true;
        }
      }
      if(!e.freeze)e.wait=3.4;
      return hold();
    case 'acrobat':
      if(!e.vault){
        if(e.wait||d>4.5)return false;
        const q=point(p,a,1.25);
        e.land=tile(g,q)&&!tile(g,q).wall?q:{x:p.x,y:p.y};e.vault=.79;
        squadMark(g,e,e.land,1.15,e.vault,red);
      }
      const u=dt/max(dt,e.vault);
      e.x+=(e.land.x-e.x)*u;e.y+=(e.land.y-e.y)*u;
      e.air=limit(e,'vault',dt);e.a=angle(e,p);
      e.lift=sin(Math.PI*e.vault/.79)*1.55;e.z=ground(g,e)+e.lift;
      if(!e.vault){pulse(g,e,e,1.15,2);e.wait=2.15}
      return true;
  }
}

// Exit Hall encounters. The timers, targets and linked parts live in the
// snapshot, so a save or an online guest sees the exact phase of the fight.
const hallBosses={
  boss_void:'Jump the broken gold rims. Green rings are harmless.',
  boss_splitter:'Two blasts. Slip between the circles before they burst.',
  boss_clockwork:'Jump the gold hand. Cross red at the gap. Hit the open hub.',
  boss_tide:'Find high ground. Ride the blue water back toward the Tide.',
  boss_puppet:'Break two legs to bring the armor down.',
  boss_eclipse:'Track the golden footprints through the shadow.',
  boss_forge:'Strike a blue valve to jam the press.',
  boss_choir:'Listen for the sour note. Strike the cracked mask.'
};
function hallSockets(g,e){
  return g.enemies.filter(q=>q.socketBoss===e.id&&q.hp>0);
}
function socketPoint(g,e,q){
  const a={x:clamp(q.x,.47,W-.47),y:clamp(q.y,.47,H-.47)};
  if(!tile(g,a).wall&&!dangerous(tile(g,a)))return a;
  // A rolling terrace or a pillar can occupy a leg's intended landing.
  // Choose a nearby clear foothold, never a point outside the room.
  let best=a,score=Infinity;
  for(let i=0;i<g.tiles.length;i++){
    const t=g.tiles[i];if(t.wall||t.hazard)continue;
    const b=middle(i),d=distance(a,b);
    if(d<score&&distance(b,e)>1.1){best=b;score=d}
  }
  return best;
}
// These targets use the very same hit tests as a Guardian, including swept
// blades, beams, explosions and piercing shots. They never roll loot or AI.
function hallSocket(g,e,kind,n,q){
  q=socketPoint(g,e,q);
  const hp=kind==='leg'?max(1,round(.057*e.maxHp)):1;
  const o={...baseActor(),id:++g.uid,type:'corrupted',socketBoss:e.id,socket:kind,n,
    x:q.x,y:q.y,z:ground(g,q),anchor:q,r:kind==='double'?e.r:.4,hp,maxHp:hp,name:kind,
    stage:'track',actions:[],speed:0,touch:0,stun:0,slow:0,poison:0,acid:0,shield:false};
  g.enemies.push(o);return o;
}
function clearBossSockets(g){
  if(!g.enemies.some(q=>q.socketBoss))return;
  const owners=new Set(g.enemies.filter(q=>q.boss&&q.hp>0).map(q=>q.id));
  g.enemies=g.enemies.filter(q=>!q.socketBoss||q.hp>0&&owners.has(q.socketBoss));
}
function hallOpen(g,e,duration,msg){
  const s=e.hall;
  s.open=duration;s.t=0;s.mark=null;s.flash=-1;s.beat=-1;
  for(const q of hallSockets(g,e))q.hidden=true;
  g.warnings=g.warnings.filter(w=>w.owner!==e.id);
  fx(g,'ring',e,mint,1.55);text(g,e,msg,mint);sound(g,'skill');
}
function bossImpact(g,e,damage,owner,source){
  if(e.socketBoss){
    const host=g.enemies.find(q=>q.id===e.socketBoss&&q.hp>0);
    const s=host?.hall;
    if(!s||s.open>0||owner<0)return 0;
    if(e.socket==='double'||e.socket==='mask'&&(!s.sung||e.n!==s.off)){
      if(!e.hurt)fx(g,'ring',e,violet,.43,.14);
      e.hurt=.12;return 0;
    }
    if(e.socket==='leg')return damage;
    hallOpen(g,host,3,e.socket==='valve'?'PRESS JAMMED':'SILENCED');
    if(e.socket==='mask')s.sung=false;
    // A switch reacts to a hit, but is neither a kill nor free damage.
    return 0;
  }
  if(!e.hall)return damage;
  if(e.hall.open>0)return damage*1.65;
  if(e.type==='boss_clockwork')return damage*.62;
  if(e.type==='boss_puppet')return damage*.23;
  if(e.type==='boss_choir'||e.type==='boss_forge')return damage*.53;
  return damage;
}
function hallMove(g,e,q,dt,speed){
  const d=distance(e,q),f=min(1,speed*dt/max(.001,d));
  const x=e.x+(q.x-e.x)*f,y=e.y+(q.y-e.y)*f;
  if(tile(g,{x,y})?.wall)return;
  e.x=x;e.y=y;e.moving=d>.025;e.walk+=d*f;e.z=ground(g,e);
}
function hallMark(g,e,q,r,t,color=red){
  g.warnings.push({kind:'circle',owner:e.id,x:q.x,y:q.y,r,duration:t,t,color});
}
function hallAim(g,e,p,s,t,count=1){
  const a=angle(e,p);
  s.bolts=Array.from({length:count},(_,i)=>a+(i-(count-1)/2)*.29);
  s.fire=t;
  for(const dir of s.bolts){
    const q=point(e,dir,min(12,distance(e,p)+2));
    g.warnings.push({kind:'line',owner:e.id,x:e.x,y:e.y,x2:q.x,y2:q.y,
      r:.1,t,duration:t,color:dangerColor(e)});
  }
  sound(g,'warn');
}
function hallVoid(g,e,p,s,dt){
  if(!s.holes){
    const center={x:clamp(p.x,3.1,21),y:clamp(p.y,1.3,10.7)};
    s.holes=[{...center,real:true}];
    const offset=random(g)*TURN;
    for(let n=0;n<4;n++){
      const q=point(center,offset+n*TURN/4,2.35);
      if(q.x>2.6&&q.x<W-.9&&q.y>.9&&q.y<H-.9&&!tile(g,q).wall)
        s.holes.push({...q,real:n%2===1});
    }
    // If the target hugs a corner there must still be a real and a false rim.
    if(!s.holes.some(q=>!q.real))s.holes.push({x:center.x>12?7:17,y:5.5,real:false});
    sound(g,'warn');
  }
  if(s.t>=1&&s.t<3.1){
    for(const h of g.players){
      if(!present(h)||h.air||h.dash)continue;
      if(!s.holes.some(q=>q.real&&distance(q,h)<.72))continue;
      fx(g,'burst',h,violet,.9);
      Object.assign(h,{x:1.5,y:5.25+h.id*.44,z:0,vx:0,vy:0,inv:max(.95,h.inv)});
      text(g,h,'VOID',gold);fx(g,'ring',h,violet,.73);sound(g,'jump');
    }
  }
  if(!s.aimed&&s.t>1.45){s.aimed=true;hallAim(g,e,p,s,.82,3)}
  if(s.t>3.85){s.t=0;s.aimed=false;s.holes=null}
}
function hallSplit(g,e,p,s,dt){
  if(!s.pair){
    const side=p.y<6?1:-1;
    const x=clamp(p.x,1.4,W-1.4),y=clamp(p.y,1.4,H-1.4);
    s.pair=[{x,y},{x,y:y+side*3.83}];
    for(const q of s.pair)hallMark(g,e,q,1.38,1.2,violet);
    sound(g,'warn');
  }
  if(s.t>=1.2&&!s.burst){
    s.burst=true;
    for(const q of s.pair)pulse(g,e,q,1.38,2);
  }
  if(s.burst)hallMove(g,e,p,dt,e.speed);
  if(s.t>3.2){s.t=0;s.pair=null;s.burst=false}
}
function hallClock(g,e,p,s,dt){
  const base=s.startAngle??=angle(e,p);
  // Two revolutions against one. The fast hand runs at floor level.
  const u=clamp((s.t-1.05)/6.2,0,1);
  s.low=base+2*TURN*u;s.high=base+TURN*u;
  if(s.t<1.05)return;
  if(u>=1){s.startAngle=base+.44;hallOpen(g,e,1.65,'OPEN HUB');return}
  for(const h of g.players){
    if(!present(h))continue;
    const d=distance(e,h),a=angle(e,h);
    const cuts=dir=>cos(a-dir)>0&&abs(d*sin(a-dir))<.29;
    if(d>.53&&d<6.65&&cuts(s.low)&&!h.air)enemyHit(g,e,h,2);
    if(d>.53&&d<7.7&&(d<2.2||d>4.15)&&cuts(s.high))enemyHit(g,e,h,2);
  }
}
function hallTide(g,e,p,s,dt){
  if(s.dry===undefined){s.dry=roll(g,4);s.side=e.y<6?1:-1;sound(g,'warn')}
  const target={x:15.5,y:s.side>0?9.5:2.5};
  hallMove(g,e,target,dt,e.speed*1.45);
  s.back=s.t>4.3;
  s.front=s.back?-1+(s.t-4.3)*8:25-(s.t-1.05)*8;
  if(s.t>1.05){
    for(const h of g.players){
      if(!present(h)||h.air||h.z>.3||floor(h.y/3)===s.dry||abs(h.x-s.front)>1.05)continue;
      if(!s.back)enemyHit(g,e,h,2,{x:h.x+1,y:h.y});
      translate(g,h,(s.back?4.8:-2.7)*dt,0);h.z=ground(g,h);
    }
  }
  if(s.t>7.8){s.t=0;delete s.dry}
}
function hallPuppet(g,e,p,s,dt){
  if(!s.legs){
    for(let i=0;i<4;i++)hallSocket(g,e,'leg',i,e);
    s.legs=true;
  }
  const legs=hallSockets(g,e);
  if(legs.length<=2){
    for(const q of legs)q.hp=0;
    s.legs=false;s.stomp=null;hallOpen(g,e,3.2,'PILOT EXPOSED');return;
  }
  if(!s.stomp)hallMove(g,e,{x:clamp(p.x,2,W-2),y:clamp(p.y,2,H-2)},dt,e.speed);
  for(const q of legs){
    const pos=socketPoint(g,e,point(e,TURN*(q.n+.5)/4+.08*sin(4*s.t+q.n*3),1.63));
    q.x=pos.x;q.y=pos.y;q.z=ground(g,q);
  }
  if(s.t>.8&&!s.stomp){
    s.stomp={x:p.x,y:p.y};
    hallMark(g,e,s.stomp,1.68,1);sound(g,'warn');
  }
  if(s.t>=1.8&&s.stomp){
    pulse(g,e,s.stomp,1.68,3);s.stomp=null;s.t=-1;
  }
}
function hallEclipse(g,e,p,s,dt){
  const fake=hallSockets(g,e)[0]||hallSocket(g,e,'double',0,{x:e.x,y:e.y<6?8.5:3.5});
  const x=s.center??=e.x;
  // Both silhouettes cross the same band. Only the real one leaves sparks.
  s.shadow=x+clamp((s.t-1.45)*9,-25,25);
  if(s.t>=1.45&&!s.swap){
    [e.x,fake.x]=[fake.x,e.x];[e.y,fake.y]=[fake.y,e.y];
    s.swap=true;s.tracks=[];sound(g,'switch');
  }
  const a=s.t*1.7;
  for(const q of [e,fake]){
    const sign=q===fake?-1:1;
    const spot={x:clamp(x+sign*sin(a)*1.8,2,W-2),y:clamp(q.y,1.5,H-1.5)};
    hallMove(g,q,spot,dt,2.3);
    q.a=angle(q,p);
  }
  s.tracks??=[];
  if(!s.tracks.length||distance(s.tracks.at(-1),e)>.24){
    s.tracks.push({x:e.x,y:e.y});
    if(s.tracks.length>6)s.tracks.shift();
  }
  if(s.t>2.22&&!s.aimed){s.aimed=true;hallAim(g,e,p,s,.92,3)}
  if(s.t>=4.7){s.t=0;s.swap=false;s.aimed=false}
}
function hallForge(g,e,p,s,dt){
  if(!s.valves){
    const x=clamp(e.x-2,1,W-1);
    for(let n=0;n<2;n++)hallSocket(g,e,'valve',n,{x,y:clamp(e.y+(n?1.8:-1.8),.8,H-.8)});
    s.valves=true;
  }
  // A second Forge may stand near pillars. Keep its telegraph and the
  // minion it produces on the same open tile throughout the windup.
  const press=s.press??=socketPoint(g,e,{x:e.x-2,y:e.y});
  for(const h of g.players){
    if(present(h)&&!h.air&&abs(h.y-e.y)<.73&&h.x<e.x&&h.x>e.x-8)
      translate(g,h,-1.35*dt,0);
  }
  if(!s.mark&&s.t>.6){
    hallMark(g,e,press,1.22,1.08,elements.fire);s.mark=true;sound(g,'warn');
  }
  if(s.t>=1.68){
    pulse(g,e,press,1.22,3);
    if(g.enemies.filter(q=>q.forged===e.id&&active(q)).length<2){
      const q=spawn(g,'corrupted',press,'fixed');q.forged=e.id;
      q.hp=q.maxHp=max(1,round(q.hp*.42));q.vx=-6;
    }
    s.t=-1.35;s.mark=false;s.press=null;
  }
}
function hallChoir(g,e,p,s,dt){
  if(!s.masks){
    for(let n=0;n<3;n++)hallSocket(g,e,'mask',n,{x:e.x-1.85,y:clamp(e.y+2.12*(n-1),.7,H-.7)});
    s.masks=true;
  }
  if(s.beat===undefined||s.beat<0){
    s.beat=-1;s.off=roll(g,3);s.sung=false;
    s.rhythm=[0,1,2];
    if(roll(g,2))s.rhythm.reverse();
    s.lanes=s.rhythm.map((_,i)=>clamp(floor(p.y)+2*(i-1),0,11));
  }
  const beat=floor(s.t/.69);
  s.flash=s.t%.69<.5?s.rhythm[beat%3]:-1;
  if(beat!==s.beat&&beat<6){
    s.beat=beat;const n=s.rhythm[beat%3];
    if(n===s.off)s.sung=true;
    if(beat<3)sound(g,n===s.off?'warn':'switch');
    else{
      const row=s.lanes[beat%3];
      for(const h of g.players)if(floor(h.y)===row&&!h.air)enemyHit(g,e,h,2);
      for(let x=.5;x<W;x+=2)fx(g,'burst',{x,y:row+.5},violet,.56,.32);
      sound(g,'boom');
    }
  }
  if(s.t>4.4){s.t=0;s.beat=-1;s.sung=false;s.flash=-1}
}
const hallTicks={
  boss_void:hallVoid,boss_splitter:hallSplit,boss_clockwork:hallClock,boss_tide:hallTide,
  boss_puppet:hallPuppet,boss_eclipse:hallEclipse,boss_forge:hallForge,boss_choir:hallChoir
};
function bossTick(g,e,p,dt,routes){
  if(e.socketBoss){
    e.vx=e.vy=0;
    if(e.socket==='valve'||e.socket==='mask'){
      e.x=e.anchor.x;e.y=e.anchor.y;e.z=ground(g,e);
    }
    return true;
  }
  const run=hallTicks[e.type];
  if(!run||!e.boss)return false;
  if(!e.hall){
    e.hall={t:0,open:0};
    if(g.enemies.find(q=>q.boss)===e)say(g,hallBosses[e.type],3.9);
  }
  const s=e.hall;
  e.a=angle(e,p);e.moving=false;
  if(s.open>0){
    if(!limit(s,'open',dt))for(const q of hallSockets(g,e))q.hidden=false;
    return true;
  }
  if(e.stun>0||e.wait>0)return true;
  s.t+=dt;
  run(g,e,p,s,dt*(e.slow?.62:1));
  if(s.fire>0&&!limit(s,'fire',dt)){
    for(const a of s.bolts)enemyBolt(g,e,a,7,2);
    sound(g,'shoot');
  }
  e.frame=floor(e.walk*3)%4;
  return true;
}

// End Guardian specialties

function enemyTick(g,e,dt,routes) {
  if(e.hp<=0)return;
  if(e.rally){
    limit(e,'rally',dt);
    limit(e,'wait',dt*.45);
  }
  for(const k of ['hurt','wait','stun','slow','acid','hazardT','trailT'])limit(e,k,dt);
  for(const k of ['burn','poison']){
    if(e[k]>0){
      limit(e,k,dt);
      if(!limit(e,k+'T',dt)){
        hit(g,e,.58,e[k+'By'],e,{color:k==='burn'?elements.fire:elements.acid});
        e[k+'T']=.65;
      }
    }
  }
  if(e.hp<=0)return;
  let target=nearest(e,g.players,Infinity,present);
  if(!target)return;
  if(e.rally||e.elite||e.type==='commander'){
    // Only focus a high-damage hero within four tiles of the nearest option.
    const reach=distance(e,target)+4;
    for(const q of g.players)if(present(q)&&distance(q,e)<reach&&recentDps(g,q)>recentDps(g,target))target=q;
  }
  e.moving=false;
  const handled=e.boss||e.socketBoss?bossTick(g,e,target,dt,routes):
    (reserve[e.type]||e.launch)&&reserveTick(g,e,target,dt,routes);
  if(handled){
    // Special movement still goes through the shared touch and terrain checks.
  }else if(e.stage==='wind'){
    wind(g,e,dt);
  }else if(e.stage==='charge'){
    const d=movement(g,e,cos(e.a)*12,sin(e.a)*12,dt);
    for(const p of g.players)if(distance(e,p)<e.r+.32)enemyHit(g,e,p,2);
    if(d<dt*7||!limit(e,'cool',dt)){e.stage='rest';e.cool=.86}
  }else if(e.stage==='rest'||e.stun){
    movement(g,e,0,0,dt);
    if(!limit(e,'cool',dt))e.stage='track';
  }else pursue(g,e,target,routes,dt);
  e.frame=floor(e.walk*3)%4;
  if(e.hidden||e.socketBoss)return;
  if(e.touch)for(const p of g.players)if(distance(e,p)<e.r+.28)enemyHit(g,e,p,e.touch);
  const t=tile(g,e);
  if(!e.hazardT&&!e.air&&dangerous(t)&&!e.trail&&e.type!=='invis'){
    hit(g,e,t.dmg,-1,e,{color:red});e.hazardT=.88;
  }
}

function mineTick(g,s,dt) {
  const radius=s.element==='fire'?1.8:1.35;
  if(limit(s,'arm',dt))return;
  if(s.fuse>0){
    if(!limit(s,'fuse',dt)){
      for(const p of g.players)if(distance(s,p)<=radius)hurt(g,p,s.dmg,s.name,s,s.element);
      if(s.element==='acid')coat(g,s,'acid',3.6);
      fx(g,'ring',s,s.color,radius);s.t=0;sound(g,'boom');
    }
  }else if(nearest(s,g.players,1,present)){
    s.fuse=.53;
    g.warnings.push({kind:'circle',x:s.x,y:s.y,r:radius,color:s.color,t:s.fuse,duration:s.fuse});
    sound(g,'warn');
  }
}
function aimShot(g,s,dt) {
  if(s.type==='boom'&&s.t<=s.backAt){
    if(!s.returning){s.hit=[];s.returning=true}
    const p=g.players[s.owner],a=angle(s,p);
    s.vx=cos(a)*14;s.vy=sin(a)*14;
    if(distance(s,p)<.35)s.t=0;
  }else if(s.type==='wand'){
    const e=nearest(s,g.enemies,6.2,e=>active(e)&&!s.hit.includes(e.id));
    if(e){
      const old=atan2(s.vy,s.vx),a=old+clamp(delta(angle(s,e)-old),-7*dt,7*dt);
      const speed=hypot(s.vx,s.vy);
      s.vx=speed*cos(a);s.vy=speed*sin(a);
    }
  }
}
function reflect(g,s,k,dt) {
  const v='v'+k,old=s[k];s[k]+=s[v]*dt;
  const b=tile(g,s);
  if(b?.barricade&&!s.returning){reserveBreak(g,b,s.friendly);s.t=0;return}
  if(b&&(!b.wall||s.returning))return;
  s[k]=old;
  if(s.bounce>0){s.bounce--;s[v]*=-1;s.hit=[];fx(g,'burst',s,s.color,.28,.1)}
  else if(s.type==='boom'&&!s.returning)s.t=s.backAt;
  else s.t=0;
}
function mirrorShot(g,e,s){
  if(e.type!=='reflection'||!s.friendly||!g.players[s.owner])return false;
  const incoming=atan2(-s.vy,-s.vx);
  if(abs(delta(incoming-(e.facing??e.a)))>1.1)return false;
  const a=angle(s,g.players[s.owner]),speed=clamp(hypot(s.vx,s.vy),6,15);
  // Retire homing, return, burst and secondary effects on the original shot.
  // A fresh hostile bolt cannot bounce between mirrors or credit player DPS.
  g.shots.push({type:'bolt',owner:e.id,name:e.name,x:s.x,y:s.y,r:max(.14,s.r),color:'#ff679e',
    vx:cos(a)*speed,vy:sin(a)*speed,dmg:s.dmg,t:4,friendly:false});
  s.t=0;fx(g,'ring',e,'#ff98dd',.73,.23);sound(g,'switch');
  return true;
}
function projectile(g,s,dt) {
  limit(s,'t',dt);
  if(s.type==='mine'){mineTick(g,s,dt);return}
  if(s.tx!==undefined||s.type==='mortar'){
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    if(s.type==='flask'&&g.enemies.some(e=>active(e)&&distance(s,e)<=s.r+e.r&&mirrorShot(g,e,s)))return;
    if(!s.t&&s.radius){s.x=s.tx;s.y=s.ty;blast(g,s)}
    return;
  }
  aimShot(g,s,dt);
  const n=max(1,Math.ceil(hypot(s.vx,s.vy)*dt/.23));
  for(let i=0;i<n&&s.t>0;i++){
    reflect(g,s,'x',dt/n);if(s.t)reflect(g,s,'y',dt/n);
    if(!s.friendly){
      for(const p of g.players)if(present(p)&&distance(p,s)<s.r+.28){
        hurt(g,p,s.dmg,s.name,s,s.element);s.t=0;break;
      }
    }else{
      for(const e of g.enemies){
        if(!active(e)||s.hit.includes(e.id)||distance(s,e)>s.r+e.r)continue;
        if(mirrorShot(g,e,s))return;
        if(!s.radius)hit(g,e,s.dmg,s.owner,s,s.mods,s.type==='heavybow'?5:1.1);
        s.hit.push(e.id);
        if(s.type==='prism')fork(g,s,e.id);
        if(!s.pierce||s.radius){s.t=0;break}
      }
    }
  }
  if(s.radius&&!s.t)blast(g,s);
}
function frame(g,inputs,dt) {
  g.time+=dt;g.roomTime+=dt;limit(g,'toastT',dt);
  g.fx=g.fx.filter(q=>limit(q,'t',dt)>0);
  g.warnings=g.warnings.filter(q=>limit(q,'t',dt)>0);
  floorTick(g);
  for(const p of g.players){
    const recent=p.stats.recent;
    while(recent?.length&&recent[0][0]<=g.time-DPS_WINDOW)recent.shift();
    if(!p.inactive)heroTick(g,p,inputs[p.id]||{},dt);
  }
  blades(g,dt);
  const routes=[];
  for(const e of g.enemies)enemyTick(g,e,dt,routes);
  const count=g.shots.length;
  for(let i=0;i<count;i++)projectile(g,g.shots[i],dt);
  g.shots=g.shots.filter(s=>s.t>0);
  dead(g);
  if(!g.players.some(present)){
    if(g.players.some(p=>!p.inactive))g.over=true;
    return;
  }
  advance(g,dt);
}
export function step(g,inputs=[],dt=1/60) {
  // An already-open shell can also restore a pre-update save from its lobby.
  if(g.players[0]?.part.length<workbenchSize)migrate(g);
  g.sounds=[];
  if(g.over||!(dt>0)||!Number.isFinite(dt)||g.players.every(p=>p.inactive))return;
  // Limit a resumed tab's catch-up. Edges like "take" can only fire once.
  const elapsed=min(.15,dt),n=Math.ceil(elapsed*60);
  const held=n>1?inputs.map(u=>({...u,jump:false,take:false,drop:false,skill:false,lb:false,rb:false,dm:0,dr:0})):inputs;
  for(let i=0;i<n&&!g.over;i++)frame(g,i?held:inputs,elapsed/n);
}
