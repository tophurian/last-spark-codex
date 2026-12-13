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
  if(!w||!Number.isInteger(slot)||slot<0||slot>2)return false;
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
const blankSlots=()=>[null,null,null];
export function addPlayer(g,hero) {
  if(!Object.hasOwn(kits,hero)||g.players.length>=4)return null;
  const id=g.players.length, hp=g.players[0]?.maxHp||5;
  const p={...baseActor(),id,hero,x:1.5,y:5.5,hp,maxHp:hp,cd:0,cdMax:bonus(hero),
    ghost:false,inactive:false,inv:1.4,ball:0,dash:0,defeat:0,anim:'idle',action:'',actionT:0,
    melee:blankSlots(),ranged:blankSlots(),part:blankSlots(),mi:0,ri:0,bag:[],last:'melee',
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
function hit(g,e,damage,owner,source,mods={},push=0) {
  if(!active(e)||damage<=0)return;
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
      for(const e of g.enemies){
        if(!active(e)||s.hit.includes(e.id)||lineDist(e,s)>s.r+e.r)continue;
        hit(g,e,s.dmg,p.id,p,s.mods,s.push);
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
  commander:['Commander',7,1.48,0,'shot']
};
// Eligible pairs replace two random slots. Other rooms still roll freely.
const formations=[
  [2,'shield','sniper','Flank the Shield to expose the Sniper'],
  [3,'miner','ram','Watch the mines before the Ram charges'],
  [4,'pulse','invis','Dodge the pulse, then watch the triangle'],
  [5,'repair','surge','Stop the green Repair Guardian from healing allies'],
  [6,'commander','spinner','Stop the Commander before it rallies the squad']
];
const regular=Object.keys(guardians).filter(type=>type!=='repair'&&type!=='commander');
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
  const boss=type==='boss'||type==='boss_kiln',kiln=type==='boss_kiln',mini=mode==='mini';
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
    e.pattern=pick(g,Object.keys(patternNames));
    name=kiln?'Kiln':patternNames[e.pattern];
    if(g.dungeon>=3)e.actions.push(pick(g,['shot','pulse']));
    e.wait=1;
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
  e.speed*=1+min(.25,(g.dungeon-1)*.018);
  if(trait==='Swift')e.speed*=1.35;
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
  if(g.boss) {
    roster.push([random(g)<.3?'boss_kiln':'boss']);
    if(g.dungeon>=4&&random(g)<chance*.55)addPair(eligible);
    while(roster.length<min(4,g.dungeon))roster.push([pick(g,['ram','corrupted'])]);
  }else if(g.dungeon===1&&g.room===2) {
    roster.push(['corrupted','fixed'],['ram','fixed']);
  }else{
    if(g.dungeon===1)roster.push(['pulse','fixed']);
    const count=min(7,2+floor((g.dungeon-1)*.72)+floor((g.room-1)/3));
    if(eligible.length&&random(g)<chance){
      const elite=g.dungeon>=8&&random(g)<min(.62,.24+.02*(g.dungeon-8)+.05*pressure);
      addPair(eligible,elite);
      if(elite)addPair(eligible.filter(([,lead])=>lead!==g.lastFormation));
    }
    for(let n=roster.length;n<count;n++){
      const choices=regular.filter(k=>!roster.some(([a])=>k===a));
      roster.push([pick(g,choices),g.dungeon>=2&&random(g)<.24?'hybrid':'']);
    }
  }
  for(let n=0;n<extra;n++)roster.push([pick(g,['corrupted','ram','invis'])]);
  const cells=g.tiles.flatMap((t,i)=>!t.wall&&!t.hazard&&!t.ramp&&i%W>=12&&i%W<22?[middle(i)]:[]);
  for(const [i,[type,mode]] of roster.entries()){
    let candidates=cells.filter(q=>g.enemies.every(e=>distance(e,q)>=2.25));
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
    spawn(g,type,type.startsWith('boss')?{x:17.5,y:5.5}:pick(g,candidates),mode);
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
function dead(g) {
  const fallen=g.enemies.filter(e=>e.hp<=0);
  if(!fallen.length)return;
  g.enemies=g.enemies.filter(e=>e.hp>0);
  for(const e of fallen){
    g.kills++;
    interrupt(g,e);
    fx(g,'burst',e,e.boss?gold:red,e.boss?2:.9,.45);
    if(e.type==='splitter'&&!e.mini){
      for(const side of [-1,1]){
        const mini=spawn(g,'splitter',e,'mini');
        mini.vy=side*5;mini.a=e.a;
      }
    }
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
const supportable=(e,q)=>q!==e&&active(q)&&!q.boss&&q.type!=='repair'&&q.type!=='commander';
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
        return tile(g,q).wall?middle(index(q.x,q.y+1)):q;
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
  if(e.stage==='wind'){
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
  if(e.hidden)return;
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
  if(b&&(!b.wall||s.returning))return;
  s[k]=old;
  if(s.bounce>0){s.bounce--;s[v]*=-1;s.hit=[];fx(g,'burst',s,s.color,.28,.1)}
  else if(s.type==='boom'&&!s.returning)s.t=s.backAt;
  else s.t=0;
}
function projectile(g,s,dt) {
  limit(s,'t',dt);
  if(s.type==='mine'){mineTick(g,s,dt);return}
  if(s.tx!==undefined||s.type==='mortar'){
    s.x+=s.vx*dt;s.y+=s.vy*dt;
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
  g.sounds=[];
  if(g.over||!(dt>0)||!Number.isFinite(dt)||g.players.every(p=>p.inactive))return;
  // Limit a resumed tab's catch-up. Edges like "take" can only fire once.
  const elapsed=min(.15,dt),n=Math.ceil(elapsed*60);
  const held=n>1?inputs.map(u=>({...u,jump:false,take:false,drop:false,skill:false,dm:0,dr:0})):inputs;
  for(let i=0;i<n&&!g.over;i++)frame(g,i?held:inputs,elapsed/n);
}
